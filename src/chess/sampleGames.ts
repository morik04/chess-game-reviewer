export interface SampleGame {
  id: string;
  title: string;
  subtitle: string;
  pgn: string;
}

export const SAMPLE_GAMES: SampleGame[] = [
  {
    id: 'opera-game',
    title: 'The Opera Game (Morphy, 1858)',
    subtitle: '17 moves • Classic sacrifices & checkmate',
    pgn: `[Event "Paris Opera"]
[Site "Paris FRA"]
[Date "1858.??.??"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]
[ECO "C41"]
[Opening "Philidor Defense"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7
8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7
14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`,
  },
  {
    id: 'tactical-blunder',
    title: 'Club Game — Tactical Swing',
    subtitle: '16 moves • Blunders, mistakes & punishing refutations',
    pgn: `[Event "Online Rapid 10+0"]
[Date "2025.02.14"]
[White "Alex (1480)"]
[Black "Jordan (1510)"]
[WhiteElo "1480"]
[BlackElo "1510"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+
7. Nc3 Nxe4 8. O-O Bxc3 9. bxc3 d5 10. Ba3 dxc4 11. Re1 f5
12. Nd2 Kf7 13. Nxe4 fxe4 14. Rxe4 Qd5 15. Qf3+ Bf5 16. Rae1 1-0`,
  },
  {
    id: 'scholars-trap',
    title: 'Quick Blunder Showcase',
    subtitle: '10 moves • Fast test game with clear blunders',
    pgn: `[Event "Casual Blitz"]
[White "Player A"]
[Black "Player B"]
[WhiteElo "1200"]
[BlackElo "1185"]
[Result "1-0"]

1. e4 e5 2. Qh5 Nc6 3. Bc4 g6 4. Qf3 Nf6 5. Ne2 Bg7 6. d3 O-O
7. Bg5 h6 8. Bh4 d6 9. Nbc3 Bg4 10. Qxg4 1-0`,
  },
];
