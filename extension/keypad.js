/**
 * 키패드 숫자 인식
 *
 * 쿠팡 키패드는 숫자의 위치만 섞이고 모양은 일정하다. 글자의 여백을 잘라낸 뒤 작은 격자로 줄여서
 * 미리 저장해 둔 0~9 격자와 비교한다.
 *
 * @typedef {{ alpha: ArrayLike<number>, width: number, height: number }} Glyph
 * 글자 하나의 불투명도(0~255)를 왼쪽 위부터 한 줄로 늘어놓은 것
 */

const GRID_WIDTH = 8;
const GRID_HEIGHT = 12;

/** 가장 비슷한 숫자와의 평균 차이가 이보다 크면 모르는 글자로 취급 (0~1) */
const MAX_DISTANCE = 0.12;
/** 두 번째로 비슷한 숫자와의 차이가 이보다 작으면 애매한 것으로 취급 (0~1) */
const MIN_MARGIN = 0.08;

/** 0~9 순서의 기준 격자. 한 글자가 한 칸의 진하기(0~9) */
const DIGIT_TEMPLATES = [
  "026886201784487149400494782002878810018898000089980000898810018878200287494004941784487102688620",
  "468993007647930000069300000693000006930000069300000693000006930000069300000693001227952239999999",
  "568987308743488320000298000000990000039700001793000079610016970001697100169710006984222299999999",
  "158986102533697100001793000006930000386100998610003358620000029700000099000002976433588357898620",
  "000079300004993000286930006549300371493017404930471049309644695488888988000049300000493000004930",
  "399999933972222139600000396221003999984023113894000003970000009900000198000004966433587257898620",
  "003798620586335338600000683000008824541098767882994004968810018878000089482002871773378302689730",
  "999999992222259700000694000028820000496000007930000199100004960000169300002871000049500000793000",
  "147997415973379588100188881001885841148504899840277447727820028798000089882002884973379404799740",
  "037986103873377178200284980000878810018869400499288767890145428800000386000006833533685026897300",
];

/**
 * 키패드의 글자 10개를 숫자로 인식
 * @param {Glyph[]} glyphs
 * @returns {number[] | null} 글자 순서대로의 숫자. 하나라도 애매하거나 0~9가 한 번씩 나오지 않으면 null
 */
function recognizeKeypad(glyphs) {
  const digits = [];
  for (const glyph of glyphs) {
    const grid = toGrid(glyph);
    if (!grid) return null;

    const [best, second] = DIGIT_TEMPLATES.map((template, digit) => ({
      digit,
      distance: getDistance(grid, template),
    })).sort((a, b) => a.distance - b.distance);

    if (best.distance > MAX_DISTANCE) return null;
    if (second.distance - best.distance < MIN_MARGIN) return null;
    digits.push(best.digit);
  }
  return digits.length === 10 && new Set(digits).size === 10 ? digits : null;
}

/** 격자와 기준 격자의 평균 차이 (0~1) */
function getDistance(grid, template) {
  return grid.reduce((sum, v, i) => sum + Math.abs(v - template[i] / 9), 0) / grid.length;
}

/**
 * 여백을 잘라내고 GRID_WIDTH x GRID_HEIGHT 격자로 축소
 * @param {Glyph} glyph
 * @returns {number[] | null} 칸별 진하기(0~1), 글자가 없으면 null
 */
function toGrid({ alpha, width, height }) {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (alpha[y * width + x] < 128) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) return null;

  const cellWidth = (right - left + 1) / GRID_WIDTH;
  const cellHeight = (bottom - top + 1) / GRID_HEIGHT;
  const grid = [];
  for (let row = 0; row < GRID_HEIGHT; row++) {
    for (let col = 0; col < GRID_WIDTH; col++) {
      const x = left + col * cellWidth;
      const y = top + row * cellHeight;
      grid.push(averageAlpha(alpha, width, x, y, x + cellWidth, y + cellHeight));
    }
  }
  return grid;
}

/** 소수점 좌표를 포함한 사각형 영역의 평균 불투명도 (0~1) */
function averageAlpha(alpha, width, x0, y0, x1, y1) {
  let sum = 0;
  for (let y = Math.floor(y0); y < y1; y++) {
    for (let x = Math.floor(x0); x < x1; x++) {
      const overlapX = Math.min(x + 1, x1) - Math.max(x, x0);
      const overlapY = Math.min(y + 1, y1) - Math.max(y, y0);
      // 부동소수점 오차로 이미지 밖을 읽는 경우 0으로 취급
      sum += (alpha[y * width + x] ?? 0) * overlapX * overlapY;
    }
  }
  return sum / ((x1 - x0) * (y1 - y0)) / 255;
}
