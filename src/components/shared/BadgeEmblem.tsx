import {
  BookOpen,
  Bug,
  Code2,
  Cpu,
  Crown,
  Database,
  Diamond,
  Flag,
  Flame,
  Lock,
  Palette,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Zap,
} from 'lucide-react';
import type { BadgeIconKey } from '../../utils/awardsAndLabHelpers';

interface BadgeEmblemProps {
  icon: BadgeIconKey;
  tier: 'bronze' | 'silver' | 'gold' | 'royal';
  unlocked: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showDimmedIconWhenLocked?: boolean;
}

const TIER_STYLES: Record<BadgeEmblemProps['tier'], string> = {
  bronze: 'border-amber-700/60 bg-gradient-to-br from-amber-100 to-orange-200 text-amber-950',
  silver: 'border-slate-400 bg-gradient-to-br from-slate-100 to-slate-200 text-slate-900',
  gold: 'border-amber-500 bg-gradient-to-br from-amber-200 via-yellow-100 to-amber-300 text-amber-950 shadow-sm',
  royal: 'border-indigo-700 bg-gradient-to-br from-indigo-700 via-indigo-800 to-violet-800 text-amber-200 shadow-sm',
};

export function BadgeEmblem({
  icon,
  tier,
  unlocked,
  size = 'md',
  showDimmedIconWhenLocked = true,
}: BadgeEmblemProps) {
  const boxCls =
    size === 'lg'
      ? 'h-14 w-14 rounded-2xl'
      : size === 'xs'
        ? 'h-8 w-8 rounded-full'
        : size === 'sm'
          ? 'h-9 w-9 rounded-xl'
          : 'h-11 w-11 rounded-xl';
  const iconCls =
    size === 'lg'
      ? 'h-7 w-7'
      : size === 'xs'
        ? 'h-4 w-4'
        : size === 'sm'
          ? 'h-4 w-4'
          : 'h-5 w-5';

  const renderIcon = () => {
    if (!unlocked && !showDimmedIconWhenLocked) {
      return <Lock className={`${iconCls} text-slate-400`} />;
    }
    switch (icon) {
      case 'sparkles':
        return <Sparkles className={iconCls} />;
      case 'bug':
        return <Bug className={iconCls} />;
      case 'trending':
        return <TrendingUp className={iconCls} />;
      case 'shield':
        return <ShieldCheck className={iconCls} />;
      case 'code':
        return <Code2 className={iconCls} />;
      case 'database':
        return <Database className={iconCls} />;
      case 'palette':
        return <Palette className={iconCls} />;
      case 'cpu':
        return <Cpu className={iconCls} />;
      case 'diamond':
        return <Diamond className={iconCls} />;
      case 'zap':
        return <Zap className={iconCls} />;
      case 'book':
        return <BookOpen className={iconCls} />;
      case 'flag':
        return <Flag className={iconCls} />;
      case 'flame':
        return <Flame className={iconCls} />;
      case 'target':
        return <Target className={iconCls} />;
      case 'star':
        return <Star className={iconCls} />;
      case 'crown':
        return <Crown className={iconCls} />;
    }
  };

  return (
    <div
      className={`flex shrink-0 items-center justify-center border-2 transition-all ${boxCls} ${
        unlocked
          ? TIER_STYLES[tier]
          : 'border-slate-300/80 bg-slate-100/90 text-slate-400 opacity-45 grayscale'
      }`}
    >
      {renderIcon()}
    </div>
  );
}
