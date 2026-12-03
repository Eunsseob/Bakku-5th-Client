import { PixelRatio, Platform } from 'react-native';
import { SvgXml } from 'react-native-svg';

import type { MannerTier } from '../../api/mypageApi';
import { GOODS_HUNTER_XML, TRAINEE_XML } from './gradeIconXml';
import { PRO_COLLECTOR_XML } from './gradeProCollectorXml';

// 매너 지표 등급 아이콘 (Figma 3627:52068): 굿즈헌터 48×48 · 교환연습생 48×38 · 프로콜렉터 48×48
// 디자이너가 준 SVG 원본을 그대로 그린다.

const WIDTH = 48;

/**
 * react-native-svg 는 필터 값을 viewBox 배율에 맞춰 줄이지 않는다. 그대로 48 로 그리면 하이라이트가 사라진다.
 * 원본 SVG 는 그대로 두고 그릴 때만 맞춘다. 웹은 브라우저가 알아서 한다.
 * - iOS: 흐림(stdDeviation)만 배율이 빠져 있다
 * - Android: 흐림과 필터 영역(x · y · width · height) 둘 다 빠져 있고, 흐림은 픽셀 단위라 화면 밀도를 곱한다
 */
function fitFilters(xml: string, viewBox: { width: number; height: number }, height: number) {
  if (Platform.OS === 'web') return xml;
  // 가로세로 비율을 지키며 칸 안에 들어가는 배율 (SVG 기본 xMidYMid meet)
  const scale = Math.min(WIDTH / viewBox.width, height / viewBox.height);
  const isAndroid = Platform.OS === 'android';
  const blurScale = isAndroid ? scale * PixelRatio.get() : scale;

  const fitted = xml.replace(
    /stdDeviation="([\d.]+)"/g,
    (_, value: string) => `stdDeviation="${Number(value) * blurScale}"`,
  );
  if (!isAndroid) return fitted;
  return fitted.replace(/<filter [^>]+>/g, (tag) =>
    tag.replace(
      / (x|y|width|height)="([\d.]+)"/g,
      (_, name: string, value: string) => ` ${name}="${Number(value) * scale}"`,
    ),
  );
}

const SVG_ICONS = {
  PRO_COLLECTOR: {
    xml: fitFilters(PRO_COLLECTOR_XML, { width: 326, height: 334 }, 48),
    height: 48,
  },
  GOODS_HUNTER: { xml: fitFilters(GOODS_HUNTER_XML, { width: 291, height: 291 }, 48), height: 48 },
  TRAINEE: { xml: fitFilters(TRAINEE_XML, { width: 363, height: 287 }, 38), height: 38 },
};

export function GradeIcon({ tier }: { tier: MannerTier }) {
  const { xml, height } = SVG_ICONS[tier];
  return <SvgXml accessible={false} xml={xml} width={WIDTH} height={height} />;
}
