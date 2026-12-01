import { Image, PixelRatio, Platform } from 'react-native';
import { SvgXml } from 'react-native-svg';

import type { MannerTier } from '../../api/mypageApi';
import { GOODS_HUNTER_XML, TRAINEE_XML } from './gradeIconXml';

// 매너 지표 등급 아이콘 (Figma 3627:52068): 굿즈헌터 48×48 · 교환연습생 48×38 · 프로콜렉터 48×48

const WIDTH = 48;

/**
 * react-native-svg 는 필터 값을 viewBox 배율에 맞춰 줄이지 않는다. 그대로 48 로 그리면 하이라이트가 사라진다.
 * 원본 SVG 는 그대로 두고 그릴 때만 맞춘다. 웹은 브라우저가 알아서 한다.
 * - iOS: 흐림(stdDeviation)만 배율이 빠져 있다
 * - Android: 흐림과 필터 영역(x · y · width · height) 둘 다 빠져 있고, 흐림은 픽셀 단위라 화면 밀도를 곱한다
 */
function fitFilters(xml: string, viewBoxWidth: number) {
  if (Platform.OS === 'web') return xml;
  const scale = WIDTH / viewBoxWidth;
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
  GOODS_HUNTER: { xml: fitFilters(GOODS_HUNTER_XML, 291), height: 48 },
  TRAINEE: { xml: fitFilters(TRAINEE_XML, 363), height: 38 },
};

export function GradeIcon({ tier }: { tier: MannerTier }) {
  if (tier === 'PRO_COLLECTOR') {
    // TODO: 받은 등급_프로콜렉터.svg 는 확장자만 svg 이고 내용은 PNG 다. SVG 를 받으면 위처럼 바꾼다
    return (
      <Image
        accessible={false}
        source={require('@/assets/images/grade-pro-collector.png')}
        resizeMode="contain"
        style={{ width: WIDTH, height: 48 }}
      />
    );
  }
  const { xml, height } = SVG_ICONS[tier];
  return <SvgXml accessible={false} xml={xml} width={WIDTH} height={height} />;
}
