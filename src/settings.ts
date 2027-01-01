// All values to tune, in one place. Colours and piece style are the human's to choose
// later (D-1). These are plain and easy to read.
export const settings = {
  colors: {
    background: "#262522", // around the board
    lightSquare: "#e9e4d4",
    darkSquare: "#7d9272",
    chosenSquare: "#e9c257", // under the piece that was picked up or chosen
    checkSquare: "#e0786c", // under a king in check
    text: "#f1eee4", // the words next to the board
    dim: "rgba(20, 19, 17, 0.45)", // over the board while a pawn's new piece is chosen
    chooser: "#f4f1e6", // behind each piece a pawn can become
    whitePiece: "#fbfaf5",
    blackPiece: "#33302c",
    pieceOutline: "#1c1a17",
    blackPieceDetail: "#d9d4c7", // inner lines on black pieces
  },
  marks: {
    color: "rgba(28, 26, 23, 0.35)", // on the squares a piece may move to
    dot: 0.15, // radius on an empty square, as a part of a square
    ring: 0.44, // radius around a piece that can be taken
    ringWidth: 0.09,
  },
  coordinates: {
    color: "#1c1a17", // the letters a to h and numbers 1 to 8 on the edge squares
    size: 0.22, // their height, as a part of a square
    inset: 0.05, // their distance from the edge of the square
  },
  boardMarginPx: 8, // space left between the board and the edge of the screen
  dragStartPx: 5, // a press that moves less than this is a click or tap
  slideMs: 140, // how long a piece slides after a move by two clicks or taps
} as const;
