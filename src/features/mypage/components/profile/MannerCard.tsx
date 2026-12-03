import { PlusCircleIcon } from 'phosphor-react-native/src/icons/PlusCircle';
import { XIcon } from 'phosphor-react-native/src/icons/X';
import { Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { semantic } from '@/design-tokens';
import { Icon, type IconComponent } from '@/shared/components';

import type { MannerTier } from '../../api/mypageApi';
import { MANNER_TIERS } from '../../utils/mannerTier';
import { GradeIcon } from '../common/GradeIcon';

// G1-1 내 프로필 등급 카드 (3376:49236 · 등급별 색 3627:52036)

// TODO: 점수의 최댓값은 Swagger · Figma 에 없다. Figma 에서 100점이 가득 찬 바라서 100 으로 그린다
const MAX_SCORE = 100;

/** 점수 바: 높이 8. 바탕 object/inverse/neutral 위에 등급 색을 점수만큼 채운다 */
function ScoreBar({ score, colors }: { score: number; colors: [string, string] }) {
  const percent = Math.min(Math.max(score / MAX_SCORE, 0), 1) * 100;
  return (
    <Svg width="100%" height={8}>
      <Defs>
        <LinearGradient id="manner-score" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={colors[0]} />
          <Stop offset="1" stopColor={colors[1]} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height={8} rx={4} fill={semantic.object.inverse.neutral} />
      <Rect width={`${percent}%`} height={8} rx={4} fill="url(#manner-score)" />
    </Svg>
  );
}

/** 아이콘 16 + 간격 4 + body/lg */
function Stat({ icon, children }: { icon: IconComponent; children: string }) {
  return (
    <View className="flex-row items-center gap-1">
      <Icon icon={icon} size="md" color={semantic.object.alternative} />
      <Text className="font-sans text-body-lg font-normal text-object-neutral">{children}</Text>
    </View>
  );
}

type MannerCardProps = {
  /** 교환 0회면 등급 · 점수가 없다. 그러면 횟수만 보여준다 */
  tier: MannerTier | null | undefined;
  score: number | null | undefined;
  completedCount: number | undefined;
  noShowCount: number | undefined;
};

export function MannerCard({ tier, score, completedCount, noShowCount }: MannerCardProps) {
  const style = tier ? MANNER_TIERS[tier] : undefined;
  return (
    <View className="gap-2.5 rounded-16 border border-stroke-alpha-subtle py-5 pl-5 pr-3.5">
      {tier && style ? (
        <>
          <View className="flex-row items-center gap-2">
            <View className="flex-1 gap-0.5">
              <Text className={`font-sans text-title-2 font-semibold ${style.titleClassName}`}>
                {style.label}
              </Text>
              {typeof score === 'number' ? (
                <Text className="font-sans text-label-lg font-semibold text-black">
                  {`${score}점`}
                </Text>
              ) : null}
            </View>
            <GradeIcon tier={tier} />
          </View>
          {typeof score === 'number' ? <ScoreBar score={score} colors={style.bar} /> : null}
        </>
      ) : null}
      <View className="gap-0.5">
        <Stat icon={PlusCircleIcon}>{`누적교환 횟수 ${completedCount ?? '-'} 회`}</Stat>
        <Stat icon={XIcon}>{`노쇼 횟수 ${noShowCount ?? '-'} 회`}</Stat>
      </View>
    </View>
  );
}
