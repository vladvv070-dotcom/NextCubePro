/* ============================================================
   Next Cube Pro -- Roux method.

   CMLL comes from the public CMLL sheets and case names from CubingApp.
   The last pair of the second block (R, r, U, M) and the last six edges
   (M, U) were solved completely by search, so every case is here once.
   ============================================================ */

const ROUX_SETS = {
    CMLL: [
        { id: "O", title: "O", name: "O", names: "Adjacent|Diagonal", algs: [
            "R U R' F' R U R' U' R' F R2 U' R'",
            "F R U' R' U' R U R' F' R U R' U' R' F R F'"
        ] },
        { id: "H", title: "H", name: "H", names: "Column|Columns|Row|Rows", algs: [
            "R U2 R2 F R F' U2 R' F R F'",
            "R U2 R' U' R U R' U' R U' R'",
            "r U' r2 D' r U' r' D r2 U r'",
            "F R U R' U' R U R' U' R U R' U' F'"
        ] },
        { id: "Pi", title: "Pi", name: "Pi", names: "Backslash|Columns|Forward Slash|Left Bar|Right Bar|X", algs: [
            "F R' F' R U2 R U' R' U R U2 R'",
            "r U' r2 D' r U r' D r2 U r'",
            "R U2 R' U' R U R' U2 R' F R F'",
            "R' U' R' F R F' R U' R' U2 R",
            "F R U R' U' R U R' U' F'",
            "R' F R U F U' R U R' U' F'"
        ] },
        { id: "U", title: "U", name: "U", names: "Back Row|Backslash|Forward Slash|Front Row|Rows|X", algs: [
            "F R U R' U' F'",
            "R2 D' R U2 R' D R U2 R",
            "R2 D R' U2 R D' R' U2 R'",
            "R' U' R U' R' U2 R2 U R' U R U2 R'",
            "F R2 D R' U R D' R2 U' F'",
            "r U' r' U r' D' r U' r' D r"
        ] },
        { id: "T", title: "T", name: "T", names: "Back Row|Columns|Front Row|Left Bar|Right Bar|Rows", algs: [
            "r' D' r U r' D r U' r U r'",
            "r2 D' r U r' D r2 U' r' U' r",
            "r' U r U2 R2 F R F' R",
            "R U R' U' R' F R F'",
            "L' U' L U L F' L' F",
            "F R' F R2 U' R' U' R U R' F2"
        ] },
        { id: "L", title: "L", name: "L", names: "Back Commutator|Best|Diagonal|Front Commutator|Good|Pure", algs: [
            "R' U2 R' D' R U2 R' D R2",
            "F R U' R' U' R U R' F'",
            "R U2 R2 F R F' R U2 R'",
            "R U2 R D R' U2 R D' R2",
            "F R' F' R U R U' R'",
            "R U2 R' U' R U R' U' R U R' U' R U' R'"
        ] },
        { id: "S", title: "Sune", name: "Sune", names: "Backslash|Columns|Forward Slash|Left Bar|Right Bar|X", algs: [
            "R U' L' U R' U' L",
            "R U R' U' R' F R F' R U R' U R U2 R'",
            "F R' F' R U2 R U2 R'",
            "R U R' U R U2 R'",
            "R U R' U R' F R F' R U2 R'",
            "L' U2 L U2 L F' L' F"
        ] },
        { id: "AS", title: "Antisune", name: "Antisune", names: "Backslash|Columns|Forward Slash|Left Bar|Right Bar|X", algs: [
            "F' L F L' U2 L' U2 L",
            "R2 D R' U R D' R' U R' U' R U' R'",
            "L' U R U' L U R'",
            "R' U' R U' R' U R' F R F' U R",
            "R U2 R' U' R U' R'",
            "R U2 R' U2 R' F R F'"
        ] }
    ],
    FRONT: [
        { id: "WU", title: "Corner on top, white up", name: "Up", algs: [
            "R U2 R' U' R U R'",
            "R U2 R' U' r U R'",
            "r U' r' U2 r U R'",
            "R U' r' U2 M' r U R'",
            "U R U2 R' U R U' R'",
            "U r U2 r' U r U' R'",
            "U2 R U R' U R U' R'",
            "U2 R U R' U r U' R'",
            "U2 R U r' U r U' R'",
            "U2 R2 U2 R' U' R U' R2",
            "U2 r U R' U r U' R'",
            "U2 r2 U2 R' U' R U' R2",
            "U2 r2 U2 r' U' R U' R2",
            "U2 M' r U R' U r U' R'"
        ] },
        { id: "WR", title: "Corner on top, white right", name: "Right", algs: [
            "R U R'",
            "r U R'",
            "M R U R'",
            "M' r U R'",
            "R U2 M' U' R'",
            "r U2 M' U' R'",
            "r U2 M2 U' R'",
            "M R U2 M' U' R'",
            "R U' M2 U' M' U' R'",
            "U M U' M' r U R'",
            "U M' U' M R U R'",
            "U' M U M' r U R'",
            "U' M' U M R U R'",
            "U' R U2 R' U R U R'"
        ] },
        { id: "WS", title: "Corner on top, white front", name: "Front", algs: [
            "U R U' R'",
            "U r U' R'",
            "M U r U' R'",
            "M2 U r U' R'",
            "U M R U' R'",
            "U M' r U' R'",
            "U' M U2 r U' R'",
            "U' M2 U2 r U' R'",
            "U2 M U' r U' R'",
            "U2 M2 U' r U' R'",
            "U2 R U M U R'",
            "U2 R U M' U R'",
            "U2 R U M2 U R'",
            "U R U r' U' r U' R'"
        ] },
        { id: "SL", title: "Corner in the slot", name: "In slot", algs: [
            "R U M' U' R'",
            "R U' M U R'",
            "R U' M' U R'",
            "R U' M2 U R'",
            "r U M' U' R'",
            "r U' M U R'",
            "R U R' U' R U R'",
            "R U R' U' r U R'",
            "R U' M2 U2 M' U' R'",
            "R U' R' U R U' R'",
            "R U' R' U r U' R'",
            "R U2 r' U2 r U R'",
            "r U R' U' r U R'",
            "r U' R' U r U' R'",
            "R U R' U' M R U R'",
            "R U r' U' M' r U R'",
            "R U' M r' U r U' R'",
            "R U' R' U M R U' R'",
            "R U2 M' R' U2 R U R'",
            "M U R U' R' U R U' R'",
            "R U M U2 R' U r U' R'",
            "R U r' U M' U2 R U R'",
            "r U' R' U2 R U M' U R'"
        ] }
    ],
    BACK: [
        { id: "WU", title: "Corner on top, white up", name: "Up", algs: [
            "R' U2 R U R' U' R",
            "R' U2 R U r' U' R",
            "r' U r U2 r' U' R",
            "R' U r U2 M r' U' R",
            "U' R' U2 R U' R' U R",
            "U' r' U2 r U' r' U R",
            "U2 R' U' R U' R' U R",
            "U2 R' U' R U' r' U R",
            "U2 R' U' r U' r' U R",
            "U2 R2 U2 R U R' U R2",
            "U2 r' U' R U' r' U R",
            "U2 r2 U2 r U R' U R2",
            "U2 M r' U' R U' r' U R",
            "U2 r' U' R U' M' R' U R"
        ] },
        { id: "WR", title: "Corner on top, white back", name: "Back", algs: [
            "U' R' U R",
            "U' r' U R",
            "M' U' r' U R",
            "M2 U' r' U R",
            "U' M r' U R",
            "U' M' R' U R",
            "U M' U2 r' U R",
            "U M2 U2 r' U R",
            "U2 M' U r' U R",
            "U2 M2 U r' U R",
            "U2 R' U M' U R",
            "U2 R' U' M' U' R",
            "U2 R' U' M2 U' R",
            "U' R' U' r U r' U R"
        ] },
        { id: "WS", title: "Corner on top, white right", name: "Right", algs: [
            "R' U' R",
            "r' U' R",
            "M r' U' R",
            "M' R' U' R",
            "R' U2 M U R",
            "r' U2 M2 U R",
            "M' R' U2 M U R",
            "U2 M' U2 r' U' R",
            "R' U' M2 U M' U' R",
            "U M U' M' R' U' R",
            "U M' U' M r' U' R",
            "U' M U M' R' U' R",
            "U' M' U M r' U' R",
            "U R' U2 R U' R' U' R"
        ] },
        { id: "SL", title: "Corner in the slot", name: "In slot", algs: [
            "R' U M' U' R",
            "R' U M2 U' R",
            "R' U' M U R",
            "R' U' M' U R",
            "r' U M' U' R",
            "r' U' M U R",
            "R' U R U' R' U R",
            "R' U R U' r' U R",
            "R' U' M2 U2 M' U' R",
            "R' U' R U R' U' R",
            "R' U' R U r' U' R",
            "R' U2 r U2 r' U' R",
            "r' U R U' r' U R",
            "r' U' R U r' U' R",
            "R' U M' r U' r' U R",
            "R' U R U' M' R' U R",
            "R' U' R U M' R' U' R",
            "R' U' r U M r' U' R",
            "R' U2 M R U2 R' U' R",
            "M' U' R' U R U' R' U R",
            "R' U' M' U2 R U' r' U R",
            "R' U' r U' M U2 R' U' R",
            "r' U R U2 R' U M' U R"
        ] }
    ],
    EO: [
        { id: "EO", title: "Bad edges: top/bottom", name: "EO", names: "Front Arrow|Back Arrow|2/2 Opp|2/2 Adj|4/0|0/2|1/1 Front|1/1 Back|2/0 Adj|2/0 Opp|All 6", algs: [
            "M' U M'",
            "M U M'",
            "M U2 M' U2 M' U M'",
            "M2 U' M' U M'",
            "M' U2 M' U2 M' U M'",
            "M' U' M' U M U M'",
            "M' U' M' U' M U M'",
            "M' U' M U' M' U M'",
            "M' U' M' U2 M' U M'",
            "M' U M U' M' U M'",
            "M' U M' U2 M' U' M U' M' U M'"
        ] }
    ],
    EOLR: [
        { id: "E1", title: "Front Arrow", name: "Front Arrow", algs: [
            "M' U M",
            "M' U M'",
            "M' U' M",
            "M' U' M'",
            "M' U M' U M2",
            "M U M' U M' U M'",
            "M U M' U M' U' M",
            "M U' M' U' M' U M",
            "M U' M' U' M' U' M",
            "M' U M' U M' U2 M'",
            "M' U M' U' M' U2 M",
            "M' U M' U2 M' U2 M'",
            "M' U' M U' M' U2 M",
            "M' U' M' U M' U2 M",
            "M' U2 M U' M' U M"
        ] },
        { id: "E2", title: "Back Arrow", name: "Back Arrow", algs: [
            "M U M",
            "M U M'",
            "M U' M",
            "M U' M'",
            "M U M' U M2",
            "M U M' U M' U2 M'",
            "M U M' U2 M' U2 M'",
            "M' U M U M U' M'",
            "M' U M' U' M' U' M",
            "M' U M' U' M' U' M'",
            "M' U' M U' M U M'",
            "M' U' M U' M U' M",
            "M' U' M' U M' U M'",
            "M' U2 M' U M' U M'",
            "M' U2 M' U M' U' M"
        ] },
        { id: "E3", title: "2/2 Opp", name: "2/2 Opp", algs: [
            "M U2 M' U2 M' U M'",
            "M' U2 M' U2 M U M'",
            "M U2 M' U2 M' U M' U M2",
            "M2 U M' U2 M' U2 M' U M'",
            "M2 U' M' U2 M' U2 M' U M'",
            "M U M' U M U M U M' U M'",
            "M U' M' U' M' U M U M' U M'",
            "M U' M' U' M' U M U M' U' M",
            "M' U2 M U M' U M' U' M' U' M'"
        ] },
        { id: "E4", title: "2/2 Adj", name: "2/2 Adj", algs: [
            "M2 U M' U M'",
            "M2 U M' U' M'",
            "M2 U' M' U M'",
            "M2 U' M' U' M'",
            "M U M U M U' M'",
            "M U' M U' M U M'",
            "M U2 M' U M' U M'",
            "M U2 M' U' M' U' M'",
            "M' U M' U M' U M",
            "M' U M' U M' U M'",
            "M' U M' U M' U' M",
            "M' U' M U M U' M'",
            "M' U' M' U' M' U M",
            "M' U' M' U' M' U' M",
            "M2 U' M' U M' U2 M' U2 M'"
        ] },
        { id: "E5", title: "4/0", name: "4/0", algs: [
            "M' U2 M U2 M' U M'",
            "M' U2 M' U2 M' U M'",
            "M' U2 M' U2 M' U M' U M2",
            "M' U M' U M U M U M' U M'",
            "M' U' M' U' M' U M U M' U M'"
        ] },
        { id: "E6", title: "0/2", name: "0/2", algs: [
            "M U' M U M' U' M'",
            "M' U M' U' M U M'",
            "M' U' M' U M U M",
            "M' U' M' U M U M'",
            "M U' M' U' M' U M' U M' U' M"
        ] },
        { id: "E7", title: "1/1 Front", name: "1/1 Front", algs: [
            "M U M' U M U M",
            "M U M' U M U' M'",
            "M U' M' U' M U M'",
            "M U' M' U' M U' M",
            "M U' M' U' M U' M'",
            "M' U M' U M U M",
            "M' U M' U M U M'",
            "M' U M' U M U' M'",
            "M' U M' U2 M U M'",
            "M' U' M' U' M U M",
            "M' U' M' U' M U M'",
            "M' U' M' U' M U' M",
            "M' U' M U M' U M' U' M' U' M'",
            "M' U' M' U M' U M' U' M' U' M'",
            "M' U' M' U M' U2 M' U M' U M'"
        ] },
        { id: "E8", title: "1/1 Back", name: "1/1 Back", algs: [
            "M U M U M' U M'",
            "M U M U M' U' M",
            "M U' M U' M' U M",
            "M U' M U' M' U' M",
            "M U' M U' M' U' M'",
            "M U' M' U2 M' U M'",
            "M' U M U M' U M'",
            "M' U M U M' U' M",
            "M' U M U M' U' M'",
            "M' U' M U' M' U M",
            "M' U' M U' M' U' M",
            "M' U' M U' M' U' M'",
            "M U M' U M U' M' U' M' U M",
            "M' U M' U M' U' M' U' M U M'",
            "M' U' M U M' U M U M' U M'"
        ] },
        { id: "E9", title: "2/0 Adj", name: "2/0 Adj", algs: [
            "M U M U2 M U M'",
            "M U M' U2 M U' M'",
            "M U' M U2 M U' M'",
            "M U' M' U2 M U M'",
            "M' U M U2 M' U M'",
            "M' U M U2 M' U' M'",
            "M' U M' U2 M' U M'",
            "M' U' M U2 M' U M'",
            "M' U' M U2 M' U' M'",
            "M' U' M' U2 M' U M'",
            "M' U' M' U2 M' U' M'",
            "M2 U M' U M U M' U' M'",
            "M U' M' U M' U M' U' M' U' M'",
            "M' U M U M' U M U M' U M'",
            "M' U' M U' M' U' M U' M' U' M'"
        ] },
        { id: "E10", title: "2/0 Opp", name: "2/0 Opp", algs: [
            "M U M' U' M U M'",
            "M U M' U' M U' M'",
            "M' U M U' M' U M",
            "M' U M U' M' U' M",
            "M' U M U' M' U' M'",
            "M' U' M U M' U M'",
            "M' U' M U M' U' M'",
            "R U R' U' M' U R U' r'",
            "M' U' M' U' M' U M' U M' U' M"
        ] },
        { id: "E11", title: "All 6", name: "All 6", algs: [
            "M U' M' U2 M' U' M U' M' U' M'",
            "M' U M' U2 M' U M U M' U' M'",
            "M' U' M' U' M U' M' U2 M' U' M'",
            "M' U' M' U2 M' U M U M' U M'",
            "M' U' M' U2 M' U' M U' M' U' M'"
        ] }
    ],
    LR: [
        { id: "LR", title: "UL + UR", name: "LR", algs: [
            "M2 U",
            "M U2 M U",
            "M U2 M' U",
            "M' U2 M U",
            "M' U2 M' U",
            "M2 U M2 U",
            "M2 U' M2 U",
            "M2 U2 M2 U",
            "M' U2 M U M2 U",
            "M' U2 M U' M2 U",
            "M' U2 M' U M2 U",
            "M' U2 M' U' M2 U",
            "M2 U M U2 M' U",
            "M2 U M' U2 M' U",
            "M2 U' M U2 M' U",
            "M2 U' M' U2 M' U"
        ] }
    ],
    EP: [
        { id: "EP", title: "M slice", name: "EP", algs: [
            "M2",
            "M U2 M",
            "M U2 M'",
            "M' U2 M",
            "M' U2 M'",
            "M2 U2 M2",
            "M U2 M2 U2 M'",
            "M' U2 M2 U2 M'",
            "M2 U2 M U2 M",
            "M2 U2 M U2 M'",
            "M2 U2 M' U2 M",
            "M2 U2 M' U2 M'",
            "M2 U2 M' U2 M2 U2 M'"
        ] }
    ]
};

const CMLL = setEntries('CMLL', ROUX_SETS.CMLL, 'cmll');
const ROUX_FRONT = setEntries('SBF', ROUX_SETS.FRONT, 'pair-front');
const ROUX_BACK = setEntries('SBB', ROUX_SETS.BACK, 'pair-back');
const LSE_EO = setEntries('LSE', ROUX_SETS.EO, 'eo');
const LSE_EOLR = setEntries('EOLR', ROUX_SETS.EOLR, 'eolr');
const LSE_LR = setEntries('LSE', ROUX_SETS.LR, 'lr');
const LSE_EP = setEntries('LSE', ROUX_SETS.EP, 'ep');
// One look for the twist (seven basic algorithms), one for the places of the corners
const CMLL_BASIC = ['O Adjacent', 'O Diagonal', 'H Columns', 'Pi Right Bar', 'U Back Row', 'T Left Bar', 'L Good', 'Sune Left Bar', 'Antisune Right Bar'];
const CMLL_2LOOK = CMLL.filter(entry => CMLL_BASIC.includes(entry.name));
