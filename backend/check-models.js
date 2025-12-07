// check-models.js
require('dotenv').config(); // Load .env file

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
    console.error("❌ No API Key found in .env");
    process.exit(1);
}

console.log("Checking available models for key ending in...", apiKey.slice(-4));

// We use native fetch to bypass any library version issues
fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`)
    .then(res => res.json())
    .then(data => {
        if (data.error) {
            console.error("❌ Google Error:", data.error.message);
        } else {
            console.log("\n✅ AVAILABLE MODELS:");
            data.models.forEach(m => {
                // We only care about models that support 'generateContent'
                if (m.supportedGenerationMethods.includes("generateContent")) {
                    console.log(` - ${m.name.replace("models/", "")}`);
                }
            });
            console.log("\nRECOMMENDATION: Pick one of the names above for your aiService.js");
        }
    })
    .catch(err => console.error("Network Error:", err));