// 第一個快照對應畫面範例的截圖。
const comparisonFixtures = {
  malaysia: {
    teams: ['Negeri Sembilan', 'Kuching City FC'], ids: ['22838', '22634'],
    competition: 'Malaysia Super League', id: '280607', start: '2026-11-20 16:45',
    score: '0 : 2', clock: '1H 41′',
    books: [['Saba', '137415638'], ['Sbobet', '107520141']],
    markets: [{
      label: 'Full Time — 1X2', outcomes: ['Home', 'Draw', 'Away'],
      lines: [['—', '01M7VR65BKVBZRXZV77ZEY13BX']],
      snapshots: [{rows: [
        [[31.20, 7.80, 1.04]], [[41.00, 7.30, 1.04]], [[26.00, 8.40, 1.04]],
      ], movements: {'0-0-0': 'up'}}],
    }],
  },
  pohang: {
    teams: ['Pohang Steelers', 'Gamba Osaka'], ids: ['10644', '7338'],
    competition: 'AFC Champions League Elite', id: 'M-270101', start: '2026-11-30 18:00',
    score: '18:00', clock: 'Prematch',
    books: [['Saba', 'SB-270101'], ['Sbobet', 'SBO-270101', 'rev'], ['Pinnacle', 'PIN-270101']],
    markets: [
      {
        label: 'Full Time — Handicap', outcomes: ['Home', 'Away'], generated: true,
        lines: [
          ['−0.25', '01KBB7GJQG5R9DXYAB00000001', true],
          ['−0.50', '01KBB7GJQG5R9DXYAB00000002'],
          ['0', '01KBB7GJQG5R9DXYAB00000003'],
        ],
        snapshots: [
          {at: '2026-11-30T13:21:48Z', rows: [
            [[1.93, 1.98], [2.25, 1.72], [1.59, 2.49]],
            [[1.88, 1.95], [2.16, 1.73], [1.62, 2.43]],
            [[1.94, 1.95], null, [1.57, 2.52]],
            [[1.89, null], [2.22, 1.75], null],
          ]},
          {at: '2026-11-30T13:21:58Z', rows: [
            [[1.95, 1.97], [2.265823, 1.71], [1.60, 2.470588]],
            [[1.875599, 1.973042], [2.16, 1.73], [1.62, 2.43]],
            [[1.953326, 1.941482], null, [1.57, 2.52]],
            [[1.89, null], [2.22, 1.75], null],
          ]},
        ],
      },
      {
        label: 'Full Time — 1X2', outcomes: ['Home', 'Draw', 'Away'],
        lines: [['—', '01KBB7GJQG5R9DXYAB00000004']],
        snapshots: [{at: '2026-11-30T13:21:58Z', rows: [
          [[2.20, 3.20, 3.40]], [[2.15, 3.25, 3.45]], [[2.12, 3.35, 3.50]], [null],
        ]}],
      },
    ],
  },
};

function comparisonPrice(decimal, format) {
  const hk = decimal - 1;
  switch (format) {
    case 'malay': return (hk <= 1 ? hk : -1 / hk).toFixed(2);
    case 'hk': return hk.toFixed(2);
    case 'indo': return (hk >= 1 ? hk : -1 / hk).toFixed(2);
    case 'american': return (hk >= 1 ? 100 * hk : -100 / hk).toFixed(2);
    default: return decimal.toFixed(2);
  }
}
