import 'dotenv/config';
import AIEngine from "./aiEngine";

// Print whether GOOGLE_API_KEY is present (true/false) — do NOT print the key itself
console.log('GOOGLE_API_KEY present:', !!process.env.GOOGLE_API_KEY);

// Enable simple debug flag for more verbose output
const DEBUG = process.env.DEBUG === 'true' || process.env.DEBUG === '1' || !!process.env.DEBUG;
if (DEBUG) console.log('DEBUG logging enabled');

async function runTests() {
  const engine = new AIEngine();

  console.log("Running test 1: Kids, Fantasy, Easy, English");
  try {
    const kids = await engine.generateEscapeRoom({
      genre: "Fantasy",
      difficulty: "easy",
      targetAudience: "Kids",
      playerCount: 4,
      language: "English",
      useCache: false,
    });
    console.log("Kids result:", JSON.stringify(kids, null, 2));
  } catch (err) {
    console.error("Kids test failed:", err);
  }

  console.log("\nRunning test 2: Adults, Horror, Hard, Hebrew");
  try {
    const adults = await engine.generateEscapeRoom({
      genre: "Horror",
      difficulty: "hard",
      targetAudience: "Adults",
      playerCount: 2,
      language: "Hebrew",
      useCache: false,
    });
    console.log("Adults result:", JSON.stringify(adults, null, 2));
  } catch (err) {
    console.error("Adults test failed:", err);
  }
}

runTests().catch((e) => {
  console.error(e);
  process.exit(1);
});
