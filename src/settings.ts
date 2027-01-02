// All values to tune, in one place. Colours and piece style are the human's to choose
// later (D-1). These are plain and easy to read.
export const settings = {
  colors: {
    background: "#262522", // around the board
    lightSquare: "#e9e4d4",
    darkSquare: "#7d9272",
    chosenSquare: "#e9c257", // under the piece that was picked up or chosen
    lastLightSquare: "#b4d2e4", // where the last move came from and went to, on a light
    lastDarkSquare: "#6a97b0", // and on a dark square
    checkSquare: "#e0786c", // under a king in check
    text: "#f1eee4", // the words next to the board
    dim: "rgba(20, 19, 17, 0.45)", // over the board while a pawn's new piece is chosen
    chooser: "#f4f1e6", // behind each piece a pawn can become
    scoreBar: "#6a97b0", // the bar for a score
    badge: "#f1eee4", // behind the number of an option on the board
    whitePiece: "#fbfaf5",
    blackPiece: "#33302c",
    pieceOutline: "#1c1a17",
    blackPieceDetail: "#d9d4c7", // inner lines on black pieces
  },
  marks: {
    color: "rgba(28, 26, 23, 0.35)", // on the squares a piece may move to (D-8)
    dot: 0.15, // radius on an empty square, as a part of a square
    ring: 0.44, // radius around a piece that can be taken
    ringWidth: 0.09,
  },
  // The squares each side can move to or guards. Their look is the human's to choose
  // later (D-1).
  highlights: {
    yours: "#6d3fc4",
    theirs: "#e0701b",
    tintOpacity: 0.5,
    edge: 0.1, // left free around a tint on the last move, as a part of a square
    corner: 0.34, // the sides of a corner's triangle
    frameWidth: 0.08,
  },
  // The arrows you draw. Lengths are parts of a square.
  arrows: {
    color: "#c2255c",
    opacity: 0.8,
    width: 0.16,
    head: 0.42, // the length of the point
    headWidth: 0.46,
    start: 0.2, // how far from the middle of the first square it begins
  },
  // What the bots count each piece as, in points. The king cannot be taken.
  pieceValues: { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 },
  // How many of its best moves a bot shows in the list, and how many of those are also
  // numbered on the board.
  options: 5,
  boardOptions: 3,
  // How far Planner looks. More is stronger and slower, and it must move within 1 second.
  planner: {
    depth: 3, // half moves: its own, your reply, its next one
    captures: 3, // at most this many half moves of taking and check after those
    sliceMs: 40, // how long it thinks before the screen gets a turn
  },
  // Each sound is a few notes: when it starts and how long it lasts, in milliseconds,
  // and how high it is. The final sounds are the human's to choose later (D-1).
  sounds: {
    volume: 0.2,
    notes: {
      move: [{ at: 0, ms: 80, frequency: 220 }],
      capture: [
        { at: 0, ms: 60, frequency: 160 },
        { at: 55, ms: 100, frequency: 120 },
      ],
      check: [
        { at: 0, ms: 110, frequency: 587 },
        { at: 110, ms: 180, frequency: 784 },
      ],
      end: [
        { at: 0, ms: 220, frequency: 523 },
        { at: 170, ms: 220, frequency: 392 },
        { at: 340, ms: 450, frequency: 262 },
      ],
    },
  },
  coordinates: {
    color: "#1c1a17", // the letters a to h and numbers 1 to 8 on the edge squares
    size: 0.22, // their height, as a part of a square
    inset: 0.05, // their distance from the edge of the square
  },
  boardMarginPx: 8, // space left between the board and the edge of the screen
  dragStartPx: 5, // a press that moves less than this is a click or tap
  botPauseMs: 350, // a bot does not answer sooner, so that your move can be followed
  // Bot against bot: how soon each move follows at each speed, in milliseconds (D-1).
  // The second one is used at first.
  speeds: [
    { name: "Slow", ms: 2000 },
    { name: "Normal", ms: 1000 },
    { name: "Fast", ms: 400 },
  ],
  wheelStepPx: 50, // how far the wheel turns for one step of a replay
  slideMs: 140, // how long a piece slides after a move by two clicks or taps
} as const;
