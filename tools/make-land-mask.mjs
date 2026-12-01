#!/usr/bin/env node
// Builds data/globe-land-mask.png, the globe's land and sea mask, from the heightmap
// data/globe-heightmap.png. Run it from anywhere after editing the heightmap or SEA_LEVEL_M:
//
//   node tools/make-land-mask.mjs
//
// Needs a Node version with zlib.crc32, and no packages: it reads and writes the PNGs itself.
//
// The heightmap packs elevation as R * 256 + G - OFFSET_M metres. Each mask pixel is its
// height above SEA_LEVEL_M in steps of METRES_PER_STEP, counted from the middle of the
// byte range and clamped to it: open sea is the lowest byte, inland the highest, and only
// pixels near the coast keep the values in between, so the file compresses well. The
// globe (src/js/globe-shaders.js) draws the coastline where the interpolated mask crosses
// the middle of the range, which follows the heightmap's smooth coast at that sea level.
//
// SEA_LEVEL_M should equal the last seaLevel point in data/scenario-data.json;
// tools/validate.mjs warns when it does not.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const SEA_LEVEL_M = 50;
const OFFSET_M = 11000;
const METRES_PER_STEP = 1;
const MIDDLE = 255 / 2; // between the bytes for just below and at the sea level

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HEIGHTMAP = path.join(ROOT, 'data', 'globe-heightmap.png');
const MASK = path.join(ROOT, 'data', 'globe-land-mask.png');

// The pixels of an 8-bit, non-interlaced RGB or RGBA PNG, row after row.
function readPng(file) {
    const png = fs.readFileSync(file);
    const idat = [];
    let width = 0, height = 0, channels = 0;
    for (let pos = 8; pos < png.length; pos += 12 + png.readUInt32BE(pos)) {
        const type = png.toString('latin1', pos + 4, pos + 8);
        const data = png.subarray(pos + 8, pos + 8 + png.readUInt32BE(pos));
        if (type === 'IHDR') {
            width = data.readUInt32BE(0);
            height = data.readUInt32BE(4);
            const [bitDepth, colorType, , , interlace] = data.subarray(8);
            channels = { 2: 3, 6: 4 }[colorType] ?? 0;
            if (bitDepth !== 8 || !channels || interlace) {
                throw new Error(`${path.basename(file)} must be an 8-bit, non-interlaced RGB or RGBA PNG.`);
            }
        } else if (type === 'IDAT') {
            idat.push(data);
        }
    }
    const stride = width * channels;
    const filtered = zlib.inflateSync(Buffer.concat(idat));
    const px = Buffer.alloc(stride * height);
    for (let y = 0; y < height; y++) {
        const filter = filtered[y * (stride + 1)];
        for (let x = 0; x < stride; x++) {
            const i = y * stride + x;
            const left = x >= channels ? px[i - channels] : 0;
            const up = y > 0 ? px[i - stride] : 0;
            const upLeft = x >= channels && y > 0 ? px[i - stride - channels] : 0;
            px[i] = filtered[y * (stride + 1) + 1 + x] + predict(filter, left, up, upLeft);
        }
    }
    return { width, height, channels, px };
}

// The value a PNG row filter predicts for a byte from its left, upper and upper-left neighbors.
function predict(filter, left, up, upLeft) {
    switch (filter) {
        case 0: return 0;
        case 1: return left;
        case 2: return up;
        case 3: return (left + up) >> 1;
        case 4: {
            const p = left + up - upLeft;
            const toLeft = Math.abs(p - left), toUp = Math.abs(p - up), toUpLeft = Math.abs(p - upLeft);
            return toLeft <= toUp && toLeft <= toUpLeft ? left : toUp <= toUpLeft ? up : upLeft;
        }
        default: throw new Error(`Unknown PNG row filter ${filter}.`);
    }
}

// An 8-bit grayscale PNG. Every row uses the Sub filter (each byte stored as the
// difference from the one to its left), which suits the mask's long flat runs.
function writeGrayPng(file, width, height, gray) {
    const filtered = Buffer.alloc((width + 1) * height);
    for (let y = 0; y < height; y++) {
        filtered[y * (width + 1)] = 1; // the Sub filter
        for (let x = 0; x < width; x++) {
            const i = y * width + x;
            filtered[y * (width + 1) + 1 + x] = gray[i] - (x > 0 ? gray[i - 1] : 0);
        }
    }
    const header = Buffer.alloc(13); // color type, compression, filter and interlace stay 0
    header.writeUInt32BE(width, 0);
    header.writeUInt32BE(height, 4);
    header[8] = 8; // bit depth
    fs.writeFileSync(file, Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        pngChunk('IHDR', header),
        pngChunk('IDAT', zlib.deflateSync(filtered, { level: 9 })),
        pngChunk('IEND', Buffer.alloc(0)),
    ]));
}

function pngChunk(type, data) {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(data, zlib.crc32(type)));
    return Buffer.concat([length, Buffer.from(type, 'latin1'), data, crc]);
}

const { width, height, channels, px } = readPng(HEIGHTMAP);
const mask = Buffer.alloc(width * height);
let land = 0;
for (let i = 0; i < mask.length; i++) {
    const elevation = px[i * channels] * 256 + px[i * channels + 1] - OFFSET_M;
    const level = Math.round(MIDDLE + (elevation - SEA_LEVEL_M) / METRES_PER_STEP);
    mask[i] = Math.min(255, Math.max(0, level));
    if (mask[i] > MIDDLE) land++;
}
writeGrayPng(MASK, width, height, mask);

const kb = (fs.statSync(MASK).size / 1024).toFixed(0);
const share = (land / mask.length * 100).toFixed(1);
console.log(`${path.basename(MASK)}: ${width}x${height}, ${kb} KB, ${share}% land at a sea level of ${SEA_LEVEL_M} m`);

