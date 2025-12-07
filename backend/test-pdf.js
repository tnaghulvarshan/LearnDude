// test-pdf.js
const fs = require('fs');
const pdf = require('pdf-parse');

console.log("------------------------------------------------");
console.log("DEBUG CHECK:");
console.log("1. Type of 'pdf-parse' export:", typeof pdf);
console.log("2. Is it a function?", typeof pdf === 'function' ? "YES (Correct)" : "NO (Broken)");
console.log("------------------------------------------------");

// If it is a function, let's try to mock a call
if (typeof pdf === 'function') {
    console.log("Library looks healthy. The issue is likely in aiService.js or server restart.");
} else {
    console.log("CRITICAL ERROR: The library is installed but returning garbage.");
    console.log("Actual value:", pdf);
}