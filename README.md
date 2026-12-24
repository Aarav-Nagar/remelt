# Second Life

**Recycled plastic can bend more easily, so a part may need more of it. Is it still better for the climate?**

[**Open the site**](https://aarav-nagar.github.io/remelt/) · [Findings](FINDINGS.md) · [Full details](DETAILS.md)

![Two shelf brackets side by side, one new material and one recycled](docs/screenshot.png)

## What it does

Second Life designs the same shelf bracket twice, once in new material and once in recycled. Both must hold the same load and bend no more than the same limit. Then it compares the carbon footprint of making each one.

- **Pick a material** and see both designs.
- **Change the load**, the bend limit or where the bracket is held, and it works out a new shape.
- **Switch the accounting rule.** How much of the first product's pollution should the recycled part carry? The answer changes the saving.

## An example

For a bracket made of high-density polyethylene, the plastic in milk jugs:

| | New | Recycled |
|---|---|---|
| Weight | 189.1 g | 206.7 g |
| Footprint (CO₂e) | 0.357 kg | 0.116 kg |

The recycled bracket is **heavier but has about a third of the footprint**. That is when the recycled plastic carries no pollution from its first use. If it has to share some, the saving drops from about 68% to about 29%.

Recycled won all 210 cases in the main study, across a shelf bracket, a bike rack arm and a small footbridge. When we tried every pair of polypropylene data sheets for the bracket, new material sometimes won: recycled came out ahead in 1,912 of 1,961 pairs under the first rule and 1,678 under the sharing rule.

## How it works

1. Split the bracket into small squares and work out how each one bends.
2. Move material to where it does the most work, until the shape settles. This is called topology optimization.
3. Find how much material each grade needs to stay within the bend limit.
4. Multiply the weight by the material's published carbon figure.

## Run it on your computer

You need Node 22 or newer.

```sh
npm run serve    # open http://localhost:8000
npm test
npm run check    # browser check; needs Python and Playwright
```

## Good to know

- Use it to compare materials, not to approve a real part. It does not check strength, cracking, wear or screws.
- It counts making the part, not using it or throwing it away.
- Weights are estimated from a few simulated shapes, and some have large errors. When we simulated the recycled polypropylene footbridge directly, it bent 140% past the limit. Some thin metal designs were further off. See [FINDINGS.md](FINDINGS.md).
- Two standard test beams match published answers to within 0.02%.

## Credits

The solver follows Sigmund (2001) and Andreassen et al. (2011). Material sources are listed in [materials.js](docs/js/materials.js) and keep their own terms. **AI help:** Claude Code, Gemini in Antigravity and OpenAI Codex helped write and test the code, analyze the results and prepare the text and demo, at Aarav Nagar's request. The demo voice is computer generated. Code: [MIT](LICENSE).
