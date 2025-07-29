'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { SakeCard, BattleState } from '@/types/sake';
import SakeCardComponent from '@/components/SakeCard';

interface BattleArenaProps {
  playerCard: SakeCard;
  opponentCard: SakeCard;
  onBattleEnd: (winner: 'player' | 'opponent', turnCount: number, battleLog: string[]) => void;
  onBack: () => void;
}

const getFlavorBonus = (card: SakeCard) => {
  const f = card.flavorChart;
  
  // 各フレーバーのボーナス計算（フレーバー値 / 5.0 で正規化）
  const flavorMultipliers = {
    華やか: f.f1 / 5.0,
    芳醇: f.f2 / 5.0,
    重厚: f.f3 / 5.0,
    穏やか: f.f4 / 5.0,
    ドライ: f.f5 / 5.0,
    軽快: f.f6 / 5.0
  };

  return {
    // 攻撃力ボーナス（値を抑制）
    attackBonus: 
      flavorMultipliers.華やか * 0.15 + // 攻撃↑ 小 (0.3 → 0.15)
      flavorMultipliers.芳醇 * 0.08 +   // 攻撃↑ 微 (0.15 → 0.08)
      flavorMultipliers.ドライ * 0.15 + // 攻撃↑ 小 (0.3 → 0.15)
      flavorMultipliers.軽快 * 0.08,    // 攻撃↑ 微 (0.15 → 0.08)
    
    // 防御力ボーナス（値を抑制）
    defenseBonus:
      flavorMultipliers.芳醇 * 0.15 +   // 防御↑ 小 (0.3 → 0.15)
      flavorMultipliers.重厚 * 0.25 +   // 防御↑ 中 (0.5 → 0.25)
      flavorMultipliers.穏やか * 0.08 - // 防御↑ 微 (0.15 → 0.08)
      flavorMultipliers.華やか * 0.05 - // 防御↓ 微 (0.1 → 0.05)
      flavorMultipliers.ドライ * 0.05 - // 防御↓ 微 (0.1 → 0.05)
      flavorMultipliers.軽快 * 0.1,     // 防御↓ 小 (0.2 → 0.1)
    
    // HP ボーナス（値を抑制）
    hpBonus:
      flavorMultipliers.芳醇 * 0.12 +   // HP↑ 微 (0.25 → 0.12)
      flavorMultipliers.重厚 * 0.25,    // HP↑ 小 (0.5 → 0.25)
    
    // 回復力ボーナス（値を抑制）
    healingBonus:
      flavorMultipliers.穏やか * 0.4,   // HP回復↑ 小 (0.8 → 0.4)
    
    // 特殊技発動率（値を抑制）
    specialRate:
      flavorMultipliers.華やか * 0.15 + // 特殊技発動率↑ 小 (0.3 → 0.15)
      flavorMultipliers.ドライ * 0.2,   // 特殊技発動率↑ 中 (0.4 → 0.2)
    
    // 先制率ボーナス（値を抑制）
    speedBonus:
      flavorMultipliers.軽快 * 0.15     // 先制率↑ 小 (0.3 → 0.15)
  };
};

export default function BattleArena({ 
  playerCard, 
  opponentCard, 
  onBattleEnd, 
  onBack 
}: BattleArenaProps) {
  // フレーバーボーナスを適用した初期HP計算
  const playerBonus = getFlavorBonus(playerCard);
  const opponentBonus = getFlavorBonus(opponentCard);
  
  const playerMaxHp = Math.round(playerCard.hp * (1.0 + playerBonus.hpBonus)); // 基本HPを等倍に（1.2→1.0）
  const opponentMaxHp = Math.round(opponentCard.hp * (1.0 + opponentBonus.hpBonus)); // 基本HPを等倍に（1.2→1.0）
  
  // 先制判定にフレーバーボーナスを適用
  const playerSpeed = playerCard.speed * (1 + playerBonus.speedBonus);
  const opponentSpeed = opponentCard.speed * (1 + opponentBonus.speedBonus);
  
  const [battleState, setBattleState] = useState<BattleState>({
    playerCard,
    opponentCard,
    playerHp: playerMaxHp,
    opponentHp: opponentMaxHp,
    turn: playerSpeed >= opponentSpeed ? 'player' : 'opponent',
    battleLog: [`バトル開始！ ${playerCard.name} vs ${opponentCard.name}`],
    isGameOver: false
  });

  const [isAnimating, setIsAnimating] = useState(false);
  const [turnCount, setTurnCount] = useState(1);
  const [playerSpecialGauge, setPlayerSpecialGauge] = useState(0); // 必殺技ゲージ（0-100）
  const [opponentSpecialGauge, setOpponentSpecialGauge] = useState(0); // 必殺技ゲージ（0-100）
  const battleLogRef = useRef<HTMLDivElement>(null);

  const calculateDamage = (attacker: SakeCard, defender: SakeCard, isSpecialMove: boolean = false): { damage: number; isSpecial: boolean; evaded: boolean } => {
    const attackerBonus = getFlavorBonus(attacker);
    const defenderBonus = getFlavorBonus(defender);
    
    const enhancedAttack = attacker.attack * (1 + attackerBonus.attackBonus);
    const enhancedDefense = defender.defense * (1 + defenderBonus.defenseBonus);
    const evasionChance = defender.evasion / 200; // 最大50%回避
    
    // 必殺技ゲージからの必殺技か通常の確率必殺技かを判定
    let isSpecialAttack = isSpecialMove;
    if (!isSpecialMove) {
      const baseSpecialRate = 0.15; // 基本15%の必殺技発動率
      const totalSpecialRate = baseSpecialRate + attackerBonus.specialRate;
      isSpecialAttack = Math.random() < totalSpecialRate;
    }
    
    const specialMultiplier = isSpecialAttack ? (isSpecialMove ? 2.0 : 1.3) : 1.0; // ゲージ必殺技は2.0倍、通常必殺技は1.3倍
    
    // 回避判定（必殺技ゲージ技は回避不可）
    if (!isSpecialMove && Math.random() < evasionChance) {
      return { damage: 0, isSpecial: false, evaded: true }; // 回避
    }
    
    // ダメージ計算（防御力で軽減）- テンポアップ
    const baseDamage = enhancedAttack * specialMultiplier * 1.0; // ダメージを元に戻す（0.8→1.0）
    const damage = Math.max(1, Math.round(baseDamage - (enhancedDefense * 0.3))); // 防御効果を下げる（0.4→0.3）
    
    return { damage, isSpecial: isSpecialAttack, evaded: false };
  };

  const getAttackSkillName = (card: SakeCard): string => {
    // フレーバーチャートの最も高い値に基づいて技名を決定
    const flavors = {
      華やか: card.flavorChart.f1,
      芳醇: card.flavorChart.f2,
      重厚: card.flavorChart.f3,
      穏やか: card.flavorChart.f4,
      ドライ: card.flavorChart.f5,
      軽快: card.flavorChart.f6
    };

    const maxFlavor = Object.entries(flavors).reduce((a, b) => 
      a[1] > b[1] ? a : b
    );

    const skillNames = {
      華やか: ['花吹雪', '桜舞い', '華麗撃', '花嵐', '雅撃'],
      芳醇: ['香撃', '芳香波', '重打', '香風', '醸撃'],
      重厚: ['地砕き', '鉄槌', '重撃', '山崩し', '重拳'],
      穏やか: ['波動', '安らぎ', '癒撃', '和拳', '静撃'],
      ドライ: ['切断', '斬撃', '辛撃', '鋭撃', '快斬'],
      軽快: ['迅雷', 'ステップ', '連打', 'リズム撃', '突撃']
    };

    const flavorKey = maxFlavor[0] as keyof typeof skillNames;
    const skills = skillNames[flavorKey];
    let skillName = skills[Math.floor(Math.random() * skills.length)];
    
    // タグがある場合は30%の確率でタグを技名に混ぜる
    if (card.tags && card.tags.length > 0 && Math.random() < 0.3) {
      const randomTag = card.tags[Math.floor(Math.random() * card.tags.length)];
      skillName = `${randomTag}${skillName}`;
    }
    
    return skillName;
  };

  const getSpecialAttackName = (card: SakeCard): string => {
    // 必殺技は通常技よりも派手で長い名前
    const flavors = {
      華やか: card.flavorChart.f1,
      芳醇: card.flavorChart.f2,
      重厚: card.flavorChart.f3,
      穏やか: card.flavorChart.f4,
      ドライ: card.flavorChart.f5,
      軽快: card.flavorChart.f6
    };

    const maxFlavor = Object.entries(flavors).reduce((a, b) => 
      a[1] > b[1] ? a : b
    );

    const specialSkillNames = {
      華やか: ['絢爛豪華・千本桜乱舞', '雅美絶技・花鳥風月斬', '華麗究極・桜花絢爛撃', '花舞極意・春嵐怒涛', '美技秘伝・雅な舞踏剣'],
      芳醇: ['深淵秘技・香りの竜王撃', '馥郁奥義・芳香烈風波', '濃厚極技・醸造神髄打', '香気秘伝・千里香風', '芳醇究極・深遠香撃'],
      重厚: ['大地奥義・山河大地砕き', '鉄壁秘技・不動金剛撃', '重厚究極・泰山圧頂拳', '堂々極意・天地鳴動撃', '重撃秘伝・巌流島砕き'],
      穏やか: ['静寂奥義・心鎮波動撃', '安らぎ秘技・和魂洋才拳', '穏やか究極・静寂無音撃', '和み極意・平安鎮魂波', '癒技秘伝・安らぎの風'],
      ドライ: ['辛口奥義・一刀両断斬', '鋭利秘技・神速無双撃', 'ドライ究極・鋭角閃光斬', '切れ味極意・瞬殺一閃', '辛撃秘伝・スパッと斬撃'],
      軽快: ['疾風奥義・風林火山撃', '軽快秘技・神速連撃舞', '軽やか究極・疾風迅雷斬', 'スピード極意・光速突撃', '軽撃秘伝・風のごとく']
    };

    const flavorKey = maxFlavor[0] as keyof typeof specialSkillNames;
    const skills = specialSkillNames[flavorKey];
    let skillName = skills[Math.floor(Math.random() * skills.length)];
    
    // タグがある場合は50%の確率でタグを技名に混ぜる（必殺技なので確率高め）
    if (card.tags && card.tags.length > 0 && Math.random() < 0.5) {
      const randomTag = card.tags[Math.floor(Math.random() * card.tags.length)];
      // 必殺技の場合は「【タグ名】技名」という形式にする
      skillName = `【${randomTag}】${skillName}`;
    }
    
    return skillName;
  };

  const getUltimateSkillName = (card: SakeCard): string => {
    // 必殺技ゲージ技は最も豪華で長い名前
    const flavors = {
      華やか: card.flavorChart.f1,
      芳醇: card.flavorChart.f2,
      重厚: card.flavorChart.f3,
      穏やか: card.flavorChart.f4,
      ドライ: card.flavorChart.f5,
      軽快: card.flavorChart.f6
    };

    const maxFlavor = Object.entries(flavors).reduce((a, b) => 
      a[1] > b[1] ? a : b
    );

    const ultimateSkillNames = {
      華やか: ['🌸究極奥義【絢爛桜花・極楽浄土乱舞】🌸', '💖最終秘技【雅美絶世・千年桜吹雪】💖', '🎭終極義技【華麗絶倫・万華鏡幻想曲】🎭'],
      芳醇: ['🍶究極奥義【醸造神域・万年熟成爆裂拳】🍶', '🌟最終秘技【芳醇極致・香気無限大波動】🌟', '💫終極義技【深淵覚醒・香りの宇宙創世】💫'],
      重厚: ['⛰️究極奥義【大地震撼・山河一体大粉砕】⛰️', '🗿最終秘技【鉄壁無敵・不動明王金剛拳】🗿', '💎終極義技【重厚極限・泰山北斗神拳】💎'],
      穏やか: ['🕊️究極奥義【静寂涅槃・心鎮宇宙波動】🕊️', '☯️最終秘技【安らぎ無限・和魂究極治癒】☯️', '🌸終極義技【穏やか至高・平安極楽浄土】🌸'],
      ドライ: ['⚡究極奥義【辛口絶技・瞬殺無双一閃斬】⚡', '🗡️最終秘技【鋭利極限・神速光速超越撃】🗡️', '💥終極義技【ドライ至上・切断次元斬撃】💥'],
      軽快: ['🌪️究極奥義【疾風神速・風林火山連舞】🌪️', '⚡最終秘技【軽快無限・光速時空突破撃】⚡', '🌀終極義技【スピード至高・風神雷神舞踏】🌀']
    };

    const flavorKey = maxFlavor[0] as keyof typeof ultimateSkillNames;
    const skills = ultimateSkillNames[flavorKey];
    let skillName = skills[Math.floor(Math.random() * skills.length)];
    
    // タグがある場合は70%の確率でタグを技名に混ぜる（究極奥義なので確率最高）
    if (card.tags && card.tags.length > 0 && Math.random() < 0.7) {
      const randomTag = card.tags[Math.floor(Math.random() * card.tags.length)];
      // 究極奥義の場合は技名の最初の【】内にタグを挿入
      skillName = skillName.replace(/【/, `【${randomTag}・`);
    }
    
    return skillName;
  };

  const getHealSkillName = (card: SakeCard): string => {
    // フレーバーチャートの最も高い値に基づいて回復技名を決定
    const flavors = {
      華やか: card.flavorChart.f1,
      芳醇: card.flavorChart.f2,
      重厚: card.flavorChart.f3,
      穏やか: card.flavorChart.f4,
      ドライ: card.flavorChart.f5,
      軽快: card.flavorChart.f6
    };

    const maxFlavor = Object.entries(flavors).reduce((a, b) => 
      a[1] > b[1] ? a : b
    );

    const healSkillNames = {
      華やか: ['花の癒し', '桜の祝福', '華美なる回復', '花園の恵み', '雅な再生'],
      芳醇: ['香りの治癒', '芳醇な回復', '深淵の癒し', '馥郁たる回復', '濃厚な治療'],
      重厚: ['大地の癒し', '鉄壁の再生', '重厚な回復', '山の恵み', '堂々たる治療'],
      穏やか: ['静寂の癒し', '安らぎの回復', '穏やかなる治療', '和みの再生', '心安らぐ治癒'],
      ドライ: ['鋭利な治療', 'キレ味の回復', '辛口の癒し', '鋭角治療', 'スパッと回復'],
      軽快: ['疾風の癒し', '軽やかな回復', '風の治療', '軽快なる再生', 'スピード治癒']
    };

    const flavorKey = maxFlavor[0] as keyof typeof healSkillNames;
    const skills = healSkillNames[flavorKey];
    let skillName = skills[Math.floor(Math.random() * skills.length)];
    
    // タグがある場合は25%の確率でタグを技名に混ぜる（回復技なので確率低め）
    if (card.tags && card.tags.length > 0 && Math.random() < 0.25) {
      const randomTag = card.tags[Math.floor(Math.random() * card.tags.length)];
      skillName = `${randomTag}${skillName}`;
    }
    
    return skillName;
  };

  const opponentTurn = useCallback(() => {
    if (battleState.isGameOver || isAnimating) return;
    
    setIsAnimating(true);
    
    // AI判定: 必殺技ゲージが満タンなら70%の確率で必殺技、HPが低い時は回復、そうでなければ攻撃
    const shouldUseUltimate = opponentSpecialGauge >= 100 && Math.random() < 0.7;
    const shouldHeal = !shouldUseUltimate && battleState.opponentHp < opponentMaxHp * 0.25 && opponentCard.healing > 40;
    
    if (shouldUseUltimate) {
      // 必殺技ゲージ技を使用
      const attackResult = calculateDamage(opponentCard, playerCard, true);
      const skillName = getUltimateSkillName(opponentCard);
      setOpponentSpecialGauge(0); // ゲージリセット
      setBattleState(prev => {
        const newPlayerHp = Math.max(0, prev.playerHp - attackResult.damage);
        const logMessage = `🔥🔥🔥 ${opponentCard.name}の奥義《${skillName}》炸裂！！！ ${attackResult.damage}ダメージ！🔥🔥🔥`;
        
        return {
          ...prev,
          playerHp: newPlayerHp,
          turn: newPlayerHp > 0 ? 'player' : prev.turn,
          battleLog: [...prev.battleLog, logMessage]
        };
      });
      setTurnCount(prev => prev + 1);
    } else if (shouldHeal) {
      const opponentBonus = getFlavorBonus(opponentCard);
      const enhancedHealing = opponentCard.healing * (1 + opponentBonus.healingBonus);
      const healAmount = Math.round(enhancedHealing * 0.4); // 回復量を削減（0.6→0.4）
      const healSkillName = getHealSkillName(opponentCard);
      
      // 相手の回復時もゲージが減少
      setOpponentSpecialGauge(prev => Math.max(0, prev - 3)); // 回復時は3減少（5→3）
      
      setBattleState(prev => {
        const opponentMaxHp = Math.round(opponentCard.hp * (1.0 + opponentBonus.hpBonus)); // 基本HPを等倍に
        const newOpponentHp = Math.min(opponentMaxHp, prev.opponentHp + healAmount);
        const actualHeal = newOpponentHp - prev.opponentHp;
        
        return {
          ...prev,
          opponentHp: newOpponentHp,
          turn: 'player',
          battleLog: [...prev.battleLog, `${opponentCard.name}の${healSkillName}！ ${actualHeal}HP回復した！`]
        };
      });
      setTurnCount(prev => prev + 1);
    } else {
      const attackResult = calculateDamage(opponentCard, playerCard);
      const skillName = attackResult.isSpecial 
        ? getSpecialAttackName(opponentCard) 
        : getAttackSkillName(opponentCard);
      
      // ゲージ増加処理
      if (attackResult.evaded) {
        setOpponentSpecialGauge(prev => Math.min(100, prev + 20)); // 回避された時は20増加（15→20）
      } else {
        setOpponentSpecialGauge(prev => Math.min(100, prev + 15)); // 攻撃時は15増加（10→15）
      }
      
      setBattleState(prev => {
        const newPlayerHp = Math.max(0, prev.playerHp - attackResult.damage);
        let logMessage = '';
        
        if (attackResult.damage > 0) {
          if (attackResult.isSpecial) {
            logMessage = `💥💥 ${opponentCard.name}の必殺技《${skillName}》発動！！ ${attackResult.damage}ダメージ！💥💥`;
          } else {
            logMessage = `${opponentCard.name}の${skillName}！ ${attackResult.damage}ダメージ！`;
          }
        } else {
          logMessage = `${opponentCard.name}の${skillName}！ ${playerCard.name}が回避した！`;
        }
        
        return {
          ...prev,
          playerHp: newPlayerHp,
          turn: newPlayerHp > 0 ? 'player' : prev.turn,
          battleLog: [...prev.battleLog, logMessage]
        };
      });
      setTurnCount(prev => prev + 1);
    }
    
    setTimeout(() => setIsAnimating(false), 1000);
  }, [battleState, isAnimating, opponentCard, playerCard, opponentSpecialGauge]);

  // オートバトル用のタイマー
  useEffect(() => {
    if (!battleState.isGameOver && battleState.turn === 'opponent' && !isAnimating) {
      const timer = setTimeout(() => {
        opponentTurn();
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [battleState.turn, battleState.isGameOver, isAnimating, opponentTurn]);

  // ゲーム終了チェック
  useEffect(() => {
    if (battleState.playerHp <= 0 || battleState.opponentHp <= 0) {
      const winner = battleState.playerHp > 0 ? 'player' : 'opponent';
      setBattleState(prev => ({
        ...prev,
        isGameOver: true,
        winner,
        battleLog: [...prev.battleLog, `${winner === 'player' ? playerCard.name : opponentCard.name}の勝利！`]
      }));
      
      setTimeout(() => {
        onBattleEnd(winner, turnCount, battleState.battleLog);
      }, 3000);
    }
  }, [battleState.playerHp, battleState.opponentHp]);

  // バトルログの自動スクロール
  useEffect(() => {
    if (battleLogRef.current) {
      battleLogRef.current.scrollTop = battleLogRef.current.scrollHeight;
    }
  }, [battleState.battleLog]);

  const playerAttack = () => {
    if (battleState.isGameOver || battleState.turn !== 'player' || isAnimating) return;
    
    setIsAnimating(true);
    const attackResult = calculateDamage(playerCard, opponentCard);
    const skillName = attackResult.isSpecial 
      ? getSpecialAttackName(playerCard) 
      : getAttackSkillName(playerCard);
    
    // ゲージ増加処理
    if (attackResult.evaded) {
      setPlayerSpecialGauge(prev => Math.min(100, prev + 20)); // 回避された時は20増加（15→20）
    } else {
      setPlayerSpecialGauge(prev => Math.min(100, prev + 15)); // 攻撃時は15増加（10→15）
    }
    
    setBattleState(prev => {
      const newOpponentHp = Math.max(0, prev.opponentHp - attackResult.damage);
      let logMessage = '';
      
      if (attackResult.damage > 0) {
        if (attackResult.isSpecial) {
          logMessage = `⚡⚡ ${playerCard.name}の必殺技《${skillName}》発動！！ ${attackResult.damage}ダメージ！⚡⚡`;
        } else {
          logMessage = `${playerCard.name}の${skillName}！ ${attackResult.damage}ダメージ！`;
        }
      } else {
        logMessage = `${playerCard.name}の${skillName}！ ${opponentCard.name}が回避した！`;
      }
      
      return {
        ...prev,
        opponentHp: newOpponentHp,
        turn: newOpponentHp > 0 ? 'opponent' : prev.turn,
        battleLog: [...prev.battleLog, logMessage]
      };
    });
    
    setTurnCount(prev => prev + 1);
    setTimeout(() => setIsAnimating(false), 1000);
  };

  const playerUltimateAttack = () => {
    if (battleState.isGameOver || battleState.turn !== 'player' || isAnimating || playerSpecialGauge < 100) return;
    
    setIsAnimating(true);
    const attackResult = calculateDamage(playerCard, opponentCard, true);
    const skillName = getUltimateSkillName(playerCard);
    
    setPlayerSpecialGauge(0); // ゲージリセット
    
    setBattleState(prev => {
      const newOpponentHp = Math.max(0, prev.opponentHp - attackResult.damage);
      const logMessage = `🔥🔥🔥 ${playerCard.name}の奥義《${skillName}》炸裂！！！ ${attackResult.damage}ダメージ！🔥🔥🔥`;

      return {
        ...prev,
        opponentHp: newOpponentHp,
        turn: newOpponentHp > 0 ? 'opponent' : prev.turn,
        battleLog: [...prev.battleLog, logMessage]
      };
    });
    
    setTurnCount(prev => prev + 1);
    setTimeout(() => setIsAnimating(false), 1000);
  };

  const playerHeal = () => {
    if (battleState.isGameOver || battleState.turn !== 'player' || isAnimating) return;
    
    setIsAnimating(true);
    const playerBonus = getFlavorBonus(playerCard);
    const enhancedHealing = playerCard.healing * (1 + playerBonus.healingBonus);
    const healAmount = Math.round(enhancedHealing * 0.4); // 回復量を削減（0.6→0.4）
    const healSkillName = getHealSkillName(playerCard);
    
    // 回復時はゲージが減少
    setPlayerSpecialGauge(prev => Math.max(0, prev - 3)); // 回復時は3減少（5→3）
    
    setBattleState(prev => {
      const playerMaxHp = Math.round(playerCard.hp * (1.0 + playerBonus.hpBonus)); // 基本HPを等倍に
      const newPlayerHp = Math.min(playerMaxHp, prev.playerHp + healAmount);
      const actualHeal = newPlayerHp - prev.playerHp;
      
      return {
        ...prev,
        playerHp: newPlayerHp,
        turn: 'opponent',
        battleLog: [...prev.battleLog, `${playerCard.name}の${healSkillName}！ ${actualHeal}HP回復した！`]
      };
    });
    
    setTurnCount(prev => prev + 1);
    setTimeout(() => setIsAnimating(false), 1000);
  };

  const getHpPercentage = (current: number, max: number) => {
    return Math.max(0, (current / max) * 100);
  };

  const getHpColor = (percentage: number) => {
    if (percentage > 60) return '#4CAF50';
    if (percentage > 30) return '#FF9800';
    return '#f44336';
  };

  return (
    <div style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
      <style>{`
        @keyframes pulse {
          0% { box-shadow: 0 0 15px #FFD700; }
          50% { box-shadow: 0 0 25px #FFD700, 0 0 35px #FF6347; }
          100% { box-shadow: 0 0 15px #FFD700; }
        }
      `}</style>
      {/* ヘッダー */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        marginBottom: '2rem' 
      }}>
        <h2 style={{ fontSize: '2rem', fontWeight: 'bold' }}>
          ⚔️ 日本酒バトル
        </h2>
        <button
          onClick={onBack}
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: 'transparent',
            color: 'var(--foreground)',
            border: '2px solid var(--foreground)',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          戻る
        </button>
      </div>

      {/* バトルフィールド */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 300px 1fr',
        gap: '2rem',
        alignItems: 'start',
        marginBottom: '2rem'
      }}>
        {/* プレイヤーカード */}
        <div style={{ textAlign: 'center' }}>
          <h3 style={{ marginBottom: '1rem', color: '#4CAF50' }}>あなたの酒</h3>
          <div style={{ marginBottom: '1rem' }}>
            <div style={{
              width: '100%',
              height: '20px',
              backgroundColor: '#e0e0e0',
              borderRadius: '10px',
              overflow: 'hidden',
              position: 'relative'
            }}>
              <div style={{
                width: `${getHpPercentage(battleState.playerHp, playerMaxHp)}%`,
                height: '100%',
                backgroundColor: getHpColor(getHpPercentage(battleState.playerHp, playerMaxHp)),
                transition: 'width 0.5s ease'
              }}></div>
            </div>
            <p style={{ margin: '0.5rem 0', fontWeight: 'bold' }}>
              HP: {battleState.playerHp} / {playerMaxHp}
            </p>
            
            {/* 必殺技ゲージ */}
            <div style={{ marginTop: '0.5rem' }}>
              <div style={{
                width: '100%',
                height: '15px',
                backgroundColor: '#333',
                borderRadius: '8px',
                overflow: 'hidden',
                position: 'relative',
                border: '2px solid #FFD700'
              }}>
                <div style={{
                  width: `${playerSpecialGauge}%`,
                  height: '100%',
                  background: playerSpecialGauge >= 100 
                    ? 'linear-gradient(90deg, #FFD700, #FFA500, #FF6347)' 
                    : 'linear-gradient(90deg, #4169E1, #0000FF)',
                  transition: 'width 0.5s ease',
                  boxShadow: playerSpecialGauge >= 100 ? '0 0 10px #FFD700' : 'none'
                }}></div>
              </div>
              <p style={{ 
                margin: '0.25rem 0', 
                fontSize: '0.8rem', 
                fontWeight: 'bold',
                color: playerSpecialGauge >= 100 ? '#FFD700' : '#666'
              }}>
                {playerSpecialGauge >= 100 ? '🔥 奥義READY！ 🔥' : `酔いゲージ: ${playerSpecialGauge}/100`}
              </p>
            </div>
          </div>
          <SakeCardComponent card={playerCard} showStats={false} />
        </div>

        {/* 中央コントロール */}
        <div style={{ textAlign: 'center' }}>
          <div style={{
            padding: '1rem',
            backgroundColor: '#f5f5f5',
            borderRadius: '8px',
            marginBottom: '1rem'
          }}>
            <h4 style={{ 
              margin: '0 0 0.5rem 0',
              color: '#333',
              fontWeight: 'bold',
              fontSize: '1.1rem'
            }}>
              {battleState.isGameOver 
                ? '🏆 バトル終了' 
                : battleState.turn === 'player' 
                  ? '🎯 あなたのターン' 
                  : '⏳ 相手のターン'
              }
            </h4>
            
            <p style={{
              margin: '0 0 1rem 0',
              color: '#666',
              fontSize: '0.9rem',
              fontWeight: 'bold'
            }}>
              ターン {turnCount}
            </p>
            
            {!battleState.isGameOver && battleState.turn === 'player' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <button
                  onClick={playerAttack}
                  disabled={isAnimating}
                  style={{
                    padding: '0.75rem 1rem',
                    backgroundColor: isAnimating ? '#ccc' : '#f44336',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: isAnimating ? 'not-allowed' : 'pointer',
                    fontSize: '1rem',
                    fontWeight: 'bold'
                  }}
                >
                  ⚔️ 攻撃
                </button>
                <button
                  onClick={playerUltimateAttack}
                  disabled={isAnimating || playerSpecialGauge < 100}
                  style={{
                    padding: '0.75rem 1rem',
                    backgroundColor: isAnimating || playerSpecialGauge < 100 ? '#666' : '#FF6347',
                    color: 'white',
                    border: playerSpecialGauge >= 100 ? '2px solid #FFD700' : 'none',
                    borderRadius: '4px',
                    cursor: isAnimating || playerSpecialGauge < 100 ? 'not-allowed' : 'pointer',
                    fontSize: '1rem',
                    fontWeight: 'bold',
                    boxShadow: playerSpecialGauge >= 100 ? '0 0 15px #FFD700' : 'none',
                    animation: playerSpecialGauge >= 100 ? 'pulse 1.5s infinite' : 'none'
                  }}
                >
                  🔥 奥義
                </button>
                <button
                  onClick={playerHeal}
                  disabled={isAnimating}
                  style={{
                    padding: '0.75rem 1rem',
                    backgroundColor: isAnimating ? '#ccc' : '#4CAF50',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: isAnimating ? 'not-allowed' : 'pointer',
                    fontSize: '1rem',
                    fontWeight: 'bold'
                  }}
                >
                  💚 回復
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 相手カード */}
        <div style={{ textAlign: 'center' }}>
          <h3 style={{ marginBottom: '1rem', color: '#f44336' }}>相手の酒</h3>
          <div style={{ marginBottom: '1rem' }}>
            <div style={{
              width: '100%',
              height: '20px',
              backgroundColor: '#e0e0e0',
              borderRadius: '10px',
              overflow: 'hidden',
              position: 'relative'
            }}>
              <div style={{
                width: `${getHpPercentage(battleState.opponentHp, opponentMaxHp)}%`,
                height: '100%',
                backgroundColor: getHpColor(getHpPercentage(battleState.opponentHp, opponentMaxHp)),
                transition: 'width 0.5s ease'
              }}></div>
            </div>
            <p style={{ margin: '0.5rem 0', fontWeight: 'bold' }}>
              HP: {battleState.opponentHp} / {opponentMaxHp}
            </p>
            
            {/* 相手の必殺技ゲージ */}
            <div style={{ marginTop: '0.5rem' }}>
              <div style={{
                width: '100%',
                height: '15px',
                backgroundColor: '#333',
                borderRadius: '8px',
                overflow: 'hidden',
                position: 'relative',
                border: '2px solid #FF4500'
              }}>
                <div style={{
                  width: `${opponentSpecialGauge}%`,
                  height: '100%',
                  background: opponentSpecialGauge >= 100 
                    ? 'linear-gradient(90deg, #FF4500, #FF6347, #DC143C)' 
                    : 'linear-gradient(90deg, #8B0000, #DC143C)',
                  transition: 'width 0.5s ease',
                  boxShadow: opponentSpecialGauge >= 100 ? '0 0 10px #FF4500' : 'none'
                }}></div>
              </div>
              <p style={{ 
                margin: '0.25rem 0', 
                fontSize: '0.8rem', 
                fontWeight: 'bold',
                color: opponentSpecialGauge >= 100 ? '#FF4500' : '#666'
              }}>
                {opponentSpecialGauge >= 100 ? '⚠️ 奥義READY！ ⚠️' : `酔いゲージ: ${opponentSpecialGauge}/100`}
              </p>
            </div>
          </div>
          <SakeCardComponent card={opponentCard} showStats={false} />
        </div>
      </div>

      {/* バトルログ */}
      <div 
        ref={battleLogRef}
        style={{
          backgroundColor: '#f9f9f9',
          border: '1px solid #ddd',
          borderRadius: '8px',
          padding: '1rem',
          maxHeight: '250px',
          overflowY: 'auto',
          scrollBehavior: 'smooth'
        }}
      >
        <h4 style={{ 
          margin: '0 0 1rem 0',
          color: '#333',
          fontWeight: 'bold',
          fontSize: '1.1rem',
          position: 'sticky',
          top: '0',
          backgroundColor: '#f9f9f9',
          paddingBottom: '0.5rem',
          borderBottom: '1px solid #ddd'
        }}>📜 バトルログ</h4>
        <div style={{ paddingTop: '0.5rem' }}>
          {battleState.battleLog.map((log, index) => (
            <p key={index} style={{ 
              margin: '0.25rem 0', 
              fontSize: '0.9rem',
              padding: '0.25rem 0.5rem',
              borderRadius: '4px',
              backgroundColor: index === battleState.battleLog.length - 1 ? '#e8f5e8' : 'transparent',
              color: index === battleState.battleLog.length - 1 ? '#2e7d32' : '#333',
              fontWeight: index === battleState.battleLog.length - 1 ? 'bold' : 'normal',
              transition: 'all 0.3s ease'
            }}>
              {log}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}
