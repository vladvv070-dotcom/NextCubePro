/* ============================================================
   Next Cube Pro -- Petrus method.

   The 2x2x3 block is on the left and the bottom, only U and R are free.
   Edge orientation, step 4b and the last layer follow the pages of Lars
   Petrus (lar5.com); positions he does not list were solved by search.
   ============================================================ */

const PETRUS_SETS = {
    EO: [
        { id: "B2", title: "2 bad edges", name: "2 bad", algs: [
            "F R F'",
            "F R' F'",
            "F R2 F'",
            "F' U' F",
            "R F' U F",
            "R' F' U' F",
            "R2 F' U F",
            "R U F R F'"
        ] },
        { id: "B4", title: "4 bad edges", name: "4 bad", algs: [
            "B L U2 L' B'",
            "F B' R F' B",
            "F R F2 U2 F",
            "F R' F2 U' F",
            "F R2 F2 U F",
            "F' U' F2 R F'",
            "F' U' F2 R2 F'",
            "F' U2 F2 R2 F'",
            "R F R F2 U2 F",
            "R F' U' F2 R F'",
            "R' F' U2 F2 R' F'"
        ] },
        { id: "B6", title: "6 bad edges", name: "6 bad", algs: [
            "F B' R B F2 U' F",
            "F B' R F' B2 U B'",
            "R F B' R F' B2 U B'",
            "R' F B' R F' B2 U B'"
        ] }
    ],
    FRONT: [
        { id: "W0", title: "Corner on top, white up", name: "Up", algs: [
            "R U2 R' U' R U R'",
            "U R U2 R' U R U' R'",
            "U2 R U R' U R U' R'",
            "U2 R2 U2 R' U' R U' R2",
            "U2 R2 U2 R2 U' R2 U' R2"
        ] },
        { id: "W1", title: "Corner on top, white right", name: "Right", algs: [
            "R U R'",
            "R' U2 R2 U R2 U R",
            "U' R U R' U R U R'",
            "U' R U' R' U R U R'",
            "U' R U2 R' U R U R'"
        ] },
        { id: "W2", title: "Corner on top, white front", name: "Front", algs: [
            "U R U' R'",
            "U' R U R' U2 R U' R'",
            "U' R U' R' U2 R U' R'",
            "U' R U2 R' U2 R U' R'",
            "U' R' U2 R' U R' U' R U2 R"
        ] },
        { id: "SL", title: "Corner in the slot", name: "In slot", algs: [
            "R U R' U' R U R'",
            "R U' R' U R U' R'",
            "R U2 R U R' U R U2 R2",
            "R' U' R' U' R U R U R",
            "R2 U2 R' U' R U' R' U2 R'"
        ] }
    ],
    BACK: [
        { id: "W0", title: "Corner on top, white up", name: "Up", algs: [
            "R' U2 R U R' U' R",
            "U' R' U2 R U' R' U R",
            "U2 R' U' R U' R' U R",
            "U2 R2 U2 R U R' U R2",
            "U2 R2 U2 R2 U R2 U R2"
        ] },
        { id: "W1", title: "Corner on top, white back", name: "Back", algs: [
            "U' R' U R",
            "U R' U R U2 R' U R",
            "U R' U' R U2 R' U R",
            "U R' U2 R U2 R' U R",
            "U R U2 R U' R U R' U2 R'"
        ] },
        { id: "W2", title: "Corner on top, white right", name: "Right", algs: [
            "R' U' R",
            "R U2 R2 U' R2 U' R'",
            "U R' U R U' R' U' R",
            "U R' U' R U' R' U' R",
            "U' R' U' R U2 R' U' R"
        ] },
        { id: "SL", title: "Corner in the slot", name: "In slot", algs: [
            "R' U R U' R' U R",
            "R' U' R U R' U' R",
            "R U R U R U' R' U' R'",
            "R' U2 R' U' R U' R' U2 R2",
            "R2 U2 R U R' U R U2 R"
        ] }
    ],
    LL: [
        { id: "CP", title: "Step 5: place the corners", name: "Corners", names: "Adjacent (Niklas)|Diagonal", algs: [
            "L U' R' U L' U' R",
            "R' U2 L U' R U L' U R' U R"
        ] },
        { id: "CO", title: "Step 6: twist the corners", name: "Twist", names: "Pi|H|Sune|Antisune|U|T|L", algs: [
            "R U2 R2 U' R2 U' R2 U2 R",
            "R U R' U R U' R' U R U2 R'",
            "R U R' U R U2 R'",
            "R' U' R U' R' U2 R",
            "R U R' U R U2 R2 U' R U' R' U2 R",
            "R' U2 R U R' U R2 U2 R' U' R U' R'",
            "R' U2 R U R' U' R U R' U' R U R' U R"
        ] }
    ]
};

const PETRUS_EO = setEntries('PEO', PETRUS_SETS.EO, 'bad-edges');
const PETRUS_FRONT = setEntries('PLF', PETRUS_SETS.FRONT, 'pair-front');
const PETRUS_BACK = setEntries('PLB', PETRUS_SETS.BACK, 'pair-back');
const PETRUS_LL = setEntries('PLL3', PETRUS_SETS.LL, 'corners-top');
