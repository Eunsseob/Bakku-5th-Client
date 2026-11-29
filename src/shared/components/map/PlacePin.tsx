import { semantic } from '@/design-tokens';
import { View, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

// BDS 핀 (Figma: Place Pin): 지도 가운데에 꽂혀 있는 장소 선택 핀.
// 위쪽은 보라색 물방울, 아래 + 모양 표시가 실제로 고른 지점이다.

const WIDTH = 36;
const HEIGHT = 60;

/** 핀 그림 안에서 실제 지점(아래 + 모양 가운데)의 위치 (px) */
export const PLACE_PIN_ANCHOR = { x: 18, y: 52 } as const;

type PlacePinProps = {
  variant?: 'selection' | 'preview' | 'marker';
  /**
   * 선택 핀은 + 표시를, 미리보기 핀은 아이콘 전체를 부모 중앙에 맞춘다.
   */
  centered?: boolean;
  style?: ViewStyle;
};

export function PlacePin({ variant = 'selection', centered = false, style }: PlacePinProps) {
  const { accent, system } = semantic;
  const preview = variant === 'preview';
  const selection = variant === 'selection';
  const width = preview ? 27 : WIDTH;
  const height = preview ? 34 : selection ? HEIGHT : 45;
  const position: ViewStyle | undefined = centered
    ? {
        position: 'absolute',
        left: '50%',
        top: '50%',
        marginLeft: selection ? -PLACE_PIN_ANCHOR.x : -width / 2,
        marginTop: selection ? -PLACE_PIN_ANCHOR.y : -height / 2,
      }
    : undefined;

  return (
    <View accessible={false} style={[{ width, height, pointerEvents: 'none' }, position, style]}>
      <Svg
        width={width}
        height={height}
        viewBox={`0 0 ${WIDTH} ${selection ? HEIGHT : 45}`}
        fill="none"
      >
        <Path
          d="M16.5039 1.11035C21.3898 0.533171 26.1105 2.2597 29.7207 5.56738L29.7236 5.57031C33.108 8.65134 34.9999 13.0923 35 17.7422C34.9999 21.2418 34.0539 24.5183 31.9854 27.4072L31.9795 27.415L21.7715 41.9678L21.7529 41.9941L21.7363 42.0215C20.9467 43.3144 19.5003 44 17.9873 44C16.432 44 15.0307 43.2868 14.457 42.2588L14.4316 42.2139L14.4023 42.1719L4.19629 27.6211L4.19043 27.6133L4.18457 27.6045L3.9248 27.2402C1.29725 23.4512 0.438649 18.9639 1.35547 14.457L1.35742 14.4482L1.3584 14.4395C2.6754 7.31291 8.89938 1.69527 16.4629 1.11426L16.5039 1.11035Z"
          fill={accent.bold}
          stroke={accent.bolder}
          strokeWidth={2}
        />
        <Path
          d="M12 18C12 14.6867 14.6867 12.0001 18 12C21.3133 12 24 14.6867 24 18C24 21.3133 21.3133 24 18 24C14.6868 23.9999 12 21.3132 12 18Z"
          fill={system.white}
        />
        <Path
          d="M15.386 53.218C15.7719 52.8322 16.3976 52.8321 16.7835 53.218C17.169 53.6038 17.1692 54.2297 16.7835 54.6154L14.6868 56.7111C14.3009 57.0968 13.6751 57.0969 13.2893 56.7111C12.9037 56.3253 12.9037 55.6995 13.2893 55.3137L15.386 53.218ZM19.1682 53.218C19.5541 52.8321 20.1798 52.8321 20.5657 53.218L22.6614 55.3137C23.0472 55.6995 23.0472 56.3253 22.6614 56.7111C22.2755 57.0968 21.6497 57.0969 21.2639 56.7111L19.1682 54.6154C18.7824 54.2296 18.7825 53.6038 19.1682 53.218ZM13.2893 47.2893C13.6751 46.9035 14.3009 46.9037 14.6868 47.2893L16.7835 49.3859C17.1688 49.7717 17.1688 50.3967 16.7835 50.7824C16.3976 51.1683 15.7719 51.1683 15.386 50.7824L13.2893 48.6867C12.9038 48.3009 12.9036 47.675 13.2893 47.2893ZM21.3137 47.2893C21.6995 46.9035 22.3253 46.9037 22.7112 47.2893C23.0971 47.6751 23.0971 48.3009 22.7112 48.6867L20.6155 50.7824C20.2296 51.1683 19.6039 51.1683 19.218 50.7824C18.8325 50.3966 18.8325 49.7717 19.218 49.3859L21.3137 47.2893Z"
          fill={accent.boldest}
          opacity={selection ? 1 : 0}
        />
      </Svg>
    </View>
  );
}
