// Every material number used, with the page or paper it came from. All were opened on 2026-12-22.
// modulus in MPa, density in kg/m3, carbon in kg CO2e per kg of material.
import { PP_RECYCLED_SHEETS, PP_VIRGIN_SHEETS } from './pp-sheets.js';

export const SOURCES = {
  apr: {
    title: 'Franklin Associates for APR (2018): Life cycle impacts for postconsumer recycled resins: PET, HDPE and PP',
    url: 'https://plasticsrecycling.org/wp-content/uploads/2024/08/2018-APR-LCI-report.pdf',
    covers: 'Table 3-4. North American resin pellet, cradle to gate. Recycled resin with and without a share of the first virgin production.',
  },
  stoll: {
    title: 'Stoll and Sängerlaub (2021), Recycling 6, 76',
    url: 'https://doi.org/10.3390/recycling6040076',
    covers: 'Table S2. Tensile modulus from 53 recycled and 37 virgin polypropylene data sheets. Grades and fillers unknown.',
  },
  jones: {
    title: 'Jones and others (2023), Polymers 15, 4200',
    url: 'https://doi.org/10.3390/polym15214200',
    covers: 'Densities of the virgin polypropylene (900) and virgin HDPE (946) used in that study.',
  },
  purpolen: {
    title: 'mtm plastics / Borealis: Purpolen PP post-consumer recyclate data sheet (2022)',
    url: 'https://www.borealisgroup.com/storage/Datasheets/purpolen/10059650.pdf',
    covers: 'Density 915 of one recycled polypropylene grade.',
  },
  freudenthaler: {
    title: 'Freudenthaler, Fischer and Lang (2023), Polymers 15, 46',
    url: 'https://doi.org/10.3390/polym15010046',
    covers: 'Table 2. Two virgin and two post-consumer recycled blow-moulding HDPE grades, moulded and pulled the same way.',
  },
  aalborg: {
    title: 'Andersen, Giannas and Mikkelsen (Aalborg University student symposium): virgin and recycled HDPE under cyclic loading',
    url: 'https://www.aaudxp-cms.aau.dk/media/2q3h0gt2/paper-characterization-of-properties-of-virgin-and-recycled-high-density-polyethylene-under-cyclic-loading.pdf',
    covers: 'Densities: virgin HDPE 959, post-consumer recycled HDPE 960.',
  },
  iai: {
    title: 'International Aluminium Institute: greenhouse gas emissions of the aluminium sector',
    url: 'https://international-aluminium.org/statistics/greenhouse-gas-emissions-aluminium-sector/',
    covers: 'Old scrap recycling, 0.6 t CO2e per tonne. These are process emissions only, and the page says they are not a full footprint.',
  },
  iaiFaq: {
    title: 'International Aluminium Institute: aluminium carbon footprint questions',
    url: 'https://international-aluminium.org/landing/aluminium-carbon-footprint-faqs/',
    covers: 'Primary aluminium, mine to cast house: global 14.8; most footprints fall between 4.5 and 22.',
  },
  hydro: {
    title: 'Hydro CIRCAL product page',
    url: 'https://www.hydro.com/en/aluminium/products/recycled-aluminium/hydro-circal/',
    covers: 'Aluminium with at least 75% post-consumer scrap, average 1.9, checked by DNV. The page says recycled metal has the same physical qualities.',
  },
  aalco: {
    title: 'Aalco data sheet: aluminium alloy 6061 T6 extrusions',
    url: 'https://www.aalco.co.uk/datasheets/Aluminium-Alloy-6061-T6-Extrusions_145.ashx',
    covers: 'Modulus 70 GPa and density 2700.',
  },
  worldsteel: {
    title: 'worldsteel: Sustainability indicators report 2023',
    url: 'https://worldsteel.org/wp-content/uploads/Sustainability-indicators-report-2023.pdf',
    covers: 'Crude steel, t CO2 per tonne (CO2 only). Blast furnace route 2.33. Scrap-based electric furnace 0.66 (2021) and 0.68 (2022).',
  },
  eurocode: {
    title: 'Eurocode Applied: structural steel design properties (EN 1993-1-1)',
    url: 'https://eurocodeapplied.com/design/en1993/steel-design-properties',
    covers: 'Modulus 210 GPa and density 7850.',
  },
  steelRecycling: {
    title: 'SteelConstruction.info: recycling and reuse',
    url: 'https://steelconstruction.info/Recycling_and_reuse',
    covers: 'Steel can be recycled again and again without loss of properties.',
  },
};

const one = x => ({ lo: x, typ: x, hi: x });
/** For metals the shared rule is worked out here: half the virgin figure plus half the recycling figure. */
const halfAndHalf = (virgin, process) => ({
  virgin, recycledFrom: v => process.map(r => Math.round((v + r) * 500) / 1000),
});

export const MATERIALS = {
  pp: {
    name: 'Polypropylene', short: 'PP', kind: 'plastic',
    what: 'The plastic of many crates and tubs.',
    virgin: { modulus: { lo: 1000, typ: 1150, hi: 1300 }, density: { lo: 900, typ: 900, hi: 900 }, sheets: PP_VIRGIN_SHEETS },
    recycled: { modulus: { lo: 1200, typ: 1414, hi: 1557 }, density: { lo: 915, typ: 915, hi: 915 }, sheets: PP_RECYCLED_SHEETS },
    carbon: { cut: { virgin: [1.84], recycled: [0.53] }, shared: { virgin: [1.84], recycled: [1.18] } },
    rangeNote: 'Stiffness is the middle value and the middle half of the data sheets.',
    sources: ['stoll', 'apr', 'jones', 'purpolen'],
  },
  hdpe: {
    name: 'High-density polyethylene', short: 'HDPE', kind: 'plastic',
    what: 'The plastic of milk jugs and many bottles.',
    virgin: { modulus: { lo: 977, typ: 998.5, hi: 1020 }, density: { lo: 946, typ: 946, hi: 959 } },
    recycled: { modulus: { lo: 914, typ: 926.5, hi: 939 }, density: one(960) },
    carbon: { cut: { virgin: [1.89], recycled: [0.56] }, shared: { virgin: [1.89], recycled: [1.22] } },
    rangeNote: 'Two virgin and two recycled grades, tested side by side. They are bottle grades.',
    sources: ['freudenthaler', 'apr', 'jones', 'aalborg'],
  },
  aluminium: {
    name: 'Aluminium 6061', short: 'Aluminium', kind: 'metal',
    what: 'A common aluminium for bars and tubes.',
    virgin: { modulus: one(70000), density: one(2700) },
    recycled: { modulus: one(70000), density: one(2700) },
    carbon: {
      cut: { virgin: [14.8, 4.5, 22], recycled: [0.6, 1.9] },
      shared: halfAndHalf([14.8, 4.5, 22], [0.6, 1.9]),
    },
    rangeNote: 'Same stiffness assumed for both, as the same alloy. Primary aluminium ranges from 4.5 to 22 with the power it is made with.',
    sources: ['iaiFaq', 'iai', 'hydro', 'aalco'],
  },
  steel: {
    name: 'Structural steel', short: 'Steel', kind: 'metal',
    what: 'The steel of beams and brackets.',
    virgin: { modulus: one(210000), density: one(7850) },
    recycled: { modulus: one(210000), density: one(7850) },
    carbon: {
      cut: { virgin: [2.33], recycled: [0.68, 0.66] },
      shared: halfAndHalf([2.33], [0.68, 0.66]),
    },
    rangeNote: 'Same stiffness for both. "Virgin" means the blast furnace route and "recycled" the scrap furnace route.',
    sources: ['worldsteel', 'eurocode', 'steelRecycling'],
  },
};
