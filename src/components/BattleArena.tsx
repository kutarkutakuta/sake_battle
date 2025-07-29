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

  // 人気度ボーナス（scoreがある場合に段階的にボーナス、控えめに調整）
  const popularityBonus = card.score ? Math.max(0, (card.score - 3.0) * 0.1) : 0;

  return {
    // 攻撃力ボーナス
    attackBonus: 
      flavorMultipliers.華やか * 0.3 +  // 攻撃↑↑ 
      flavorMultipliers.芳醇 * 0.15 +   // 攻撃↑
      flavorMultipliers.ドライ * 0.15 + // 攻撃↑
      flavorMultipliers.軽快 * 0.15 +   // 攻撃↑
      popularityBonus * 0.15,           // 人気度による攻撃力ボーナス（0.5→0.15に削減）
    
    // 防御力ボーナス
    defenseBonus:
      flavorMultipliers.芳醇 * 0.3 +    // 防御↑↑
      flavorMultipliers.重厚 * 0.45 +   // 防御↑↑↑
      flavorMultipliers.穏やか * 0.15 - // 防御↑
      flavorMultipliers.華やか * 0.1 -  // 防御↓
      flavorMultipliers.ドライ * 0.1 -  // 防御↓
      flavorMultipliers.軽快 * 0.2 +    // 防御↓↓
      popularityBonus * 0.1,            // 人気度による防御力ボーナス（0.3→0.1に削減）
    
    // HP ボーナス
    hpBonus:
      flavorMultipliers.芳醇 * 0.2 +    // HP↑
      flavorMultipliers.重厚 * 0.3 +    // HP↑↑
      popularityBonus * 0.15,           // 人気度によるHPボーナス（0.4→0.15に削減）
    
    // 回復力ボーナス
    healingBonus:
      flavorMultipliers.穏やか * 0.5 +  // 回復↑
      popularityBonus * 0.1,            // 人気度による回復力ボーナス（0.3→0.1に削減）
    
    // 特殊技発動率
    specialRate:
      flavorMultipliers.華やか * 0.15 + // 技発動率↑
      flavorMultipliers.ドライ * 0.25 + // 技発動率↑↑
      popularityBonus * 0.05,           // 人気度による技発動率ボーナス（0.1→0.05に削減）
    
    // 先制率ボーナス
    speedBonus:
      flavorMultipliers.軽快 * 0.2 +    // 先制率↑
      popularityBonus * 0.08            // 人気度による先制率ボーナス（0.2→0.08に削減）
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
  const [overlayMessage, setOverlayMessage] = useState<string | null>(null); // オーバーレイメッセージ
  const [overlayMessageType, setOverlayMessageType] = useState<'normal' | 'damage' | 'special' | 'healing' | 'normal-player' | 'damage-player' | 'special-player' | 'healing-player' | 'normal-opponent' | 'damage-opponent' | 'special-opponent' | 'healing-opponent'>('normal'); // メッセージタイプ
  const battleLogRef = useRef<HTMLDivElement>(null);
  const overlayTimerRef = useRef<NodeJS.Timeout | null>(null); // タイマーIDをuseRefで管理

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

  // オーバーレイメッセージを表示する関数
  const showOverlayMessage = (message: string, type: 'normal' | 'damage' | 'special' | 'healing' = 'normal', isPlayer: boolean = true) => {
    // 既存のタイマーがあればクリア
    if (overlayTimerRef.current) {
      clearTimeout(overlayTimerRef.current);
      overlayTimerRef.current = null;
    }
    
    // デバッグ用ログ
    console.log(`オーバーレイメッセージ表示: "${message}" (${type}-${isPlayer ? 'player' : 'opponent'})`);
    
    setOverlayMessage(message);
    setOverlayMessageType(`${type}-${isPlayer ? 'player' : 'opponent'}` as 'normal-player' | 'damage-player' | 'special-player' | 'healing-player' | 'normal-opponent' | 'damage-opponent' | 'special-opponent' | 'healing-opponent');
    
    // 5秒後にメッセージを非表示
    overlayTimerRef.current = setTimeout(() => {
      console.log(`オーバーレイメッセージ非表示: "${message}"`);
      setOverlayMessage(null);
      overlayTimerRef.current = null;
    }, 5000);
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
        
        setTimeout(() => showOverlayMessage(`🔥🔥🔥 ${opponentCard.name}の奥義《${skillName}》炸裂！！！ ${attackResult.damage}ダメージ！🔥🔥🔥`, 'special', false), 100);
        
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
        
        setTimeout(() => showOverlayMessage(`${opponentCard.name}の${healSkillName}！ ${actualHeal}HP回復！`, 'healing', false), 100);
        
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
            setTimeout(() => showOverlayMessage(`💥💥 ${opponentCard.name}の必殺技《${skillName}》発動！！ ${attackResult.damage}ダメージ！💥💥`, 'special', false), 100);
          } else {
            logMessage = `${opponentCard.name}の${skillName}！ ${attackResult.damage}ダメージ！`;
            setTimeout(() => showOverlayMessage(`${opponentCard.name}の${skillName}！ ${attackResult.damage}ダメージ！`, 'damage', false), 100);
          }
        } else {
          logMessage = `${opponentCard.name}の${skillName}！ ${playerCard.name}が回避した！`;
          setTimeout(() => showOverlayMessage(`${opponentCard.name}の${skillName}！ ${playerCard.name}が回避した！`, 'normal', false), 100);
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
    
    setTimeout(() => setIsAnimating(false), 600); // 1000ms → 600ms に短縮
  }, [battleState, isAnimating, opponentCard, playerCard, opponentSpecialGauge]);

  // オートバトル用のタイマー
  useEffect(() => {
    if (!battleState.isGameOver && battleState.turn === 'opponent' && !isAnimating) {
      const timer = setTimeout(() => {
        opponentTurn();
      }, 1200); // 2000ms → 1200ms に短縮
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
      }, 2000); // 3000ms → 2000ms に短縮
    }
  }, [battleState.playerHp, battleState.opponentHp]);

  // オーバーレイタイマーのクリーンアップ
  useEffect(() => {
    return () => {
      if (overlayTimerRef.current) {
        clearTimeout(overlayTimerRef.current);
        overlayTimerRef.current = null;
      }
    };
  }, []);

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
          setTimeout(() => showOverlayMessage(`⚡⚡ ${playerCard.name}の必殺技《${skillName}》！ ${attackResult.damage}ダメージ！⚡⚡`, 'special', true), 100);
        } else {
          logMessage = `${playerCard.name}の${skillName}！ ${attackResult.damage}ダメージ！`;
          setTimeout(() => showOverlayMessage(`${playerCard.name}の${skillName}！ ${attackResult.damage}ダメージ！`, 'damage', true), 100);
        }
      } else {
        logMessage = `${playerCard.name}の${skillName}！ ${opponentCard.name}が回避した！`;
        setTimeout(() => showOverlayMessage(`${playerCard.name}の${skillName}！ ${opponentCard.name}が回避した！`, 'normal', true), 100);
      }
      
      return {
        ...prev,
        opponentHp: newOpponentHp,
        turn: newOpponentHp > 0 ? 'opponent' : prev.turn,
        battleLog: [...prev.battleLog, logMessage]
      };
    });
    
    setTurnCount(prev => prev + 1);
    setTimeout(() => setIsAnimating(false), 600); // 1000ms → 600ms に短縮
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
      
      setTimeout(() => showOverlayMessage(`🔥🔥🔥 ${playerCard.name}の奥義《${skillName}》炸裂！！！ ${attackResult.damage}ダメージ！🔥🔥🔥`, 'special', true), 100);

      return {
        ...prev,
        opponentHp: newOpponentHp,
        turn: newOpponentHp > 0 ? 'opponent' : prev.turn,
        battleLog: [...prev.battleLog, logMessage]
      };
    });
    
    setTurnCount(prev => prev + 1);
    setTimeout(() => setIsAnimating(false), 600); // 1000ms → 600ms に短縮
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
      
      setTimeout(() => showOverlayMessage(`${playerCard.name}の${healSkillName}！ ${actualHeal}HP回復！`, 'healing', true), 100);
      
      return {
        ...prev,
        playerHp: newPlayerHp,
        turn: 'opponent',
        battleLog: [...prev.battleLog, `${playerCard.name}の${healSkillName}！ ${actualHeal}HP回復した！`]
      };
    });
    
    setTurnCount(prev => prev + 1);
    setTimeout(() => setIsAnimating(false), 600); // 1000ms → 600ms に短縮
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
    <div style={{ 
      padding: '1rem', 
      maxWidth: '1200px', 
      margin: '0 auto',
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column'
    }} className="battle-container">
      <style>{`
        @keyframes pulse {
          0% { box-shadow: 0 0 15px #FFD700; }
          50% { box-shadow: 0 0 25px #FFD700, 0 0 35px #FF6347; }
          100% { box-shadow: 0 0 15px #FFD700; }
        }
        
        @keyframes overlayFadeIn {
          0% { 
            opacity: 0; 
            transform: translate(-50%, -50%) translateY(-30px) scale(0.8);
          }
          30% { 
            opacity: 1; 
            transform: translate(-50%, -50%) translateY(0) scale(1.1);
          }
          100% { 
            opacity: 1; 
            transform: translate(-50%, -50%) translateY(0) scale(1);
          }
        }
        
        @keyframes overlayFadeOut {
          0% { 
            opacity: 1; 
            transform: translate(-50%, -50%) translateY(0) scale(1);
          }
          100% { 
            opacity: 0; 
            transform: translate(-50%, -50%) translateY(-10px) scale(0.95);
          }
        }
        
        .overlay-message {
          position: fixed;
          top: 40%;
          left: 50%;
          transform: translate(-50%, -50%);
          z-index: 1000;
          background: rgba(0, 0, 0, 0.9);
          color: white;
          padding: 1rem 2rem;
          border-radius: 12px;
          font-size: 1.2rem;
          font-weight: bold;
          text-align: center;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
          border: 2px solid;
          animation: overlayFadeIn 0.7s ease-out;
          max-width: 80vw;
          word-wrap: break-word;
          min-width: 200px;
        }
        
        @media (max-width: 600px) {
          .battle-container {
            padding: 0.5rem !important;
          }
          .overlay-message {
            top: 35% !important;
            font-size: 1rem !important;
            padding: 0.8rem 1.5rem !important;
            max-width: 90vw !important;
          }
          .overlay-message[class*="-player"] {
            top: 30% !important;
          }
          .overlay-message[class*="-opponent"] {
            top: 40% !important;
          }
          .back-button {
            font-size: 0.8rem !important;
            padding: 0.4rem 0.8rem !important;
          }
          .battle-header h2 {
            font-size: 1.5rem !important;
            margin: 0.5rem 0 !important;
          }
          .battle-controls-top {
            margin-bottom: 0.8rem !important;
            min-height: 80px !important;
          }
          .battle-controls-top > div {
            padding: 0.8rem !important;
            max-width: 100% !important;
            min-height: 60px !important;
          }
          .battle-grid {
            display: flex !important;
            flex-direction: column !important;
            gap: 1rem !important;
            margin-bottom: 1rem !important;
            align-items: center !important;
            justify-content: center !important;
          }
          .card-section {
            width: 100% !important;
            max-width: 400px !important;
            align-items: center !important;
            margin-bottom: 0.5rem !important;
            padding: 0 0.5rem !important;
            box-sizing: border-box !important;
          }
          .card-section h3 {
            font-size: 1.05rem !important;
            margin-bottom: 0.6rem !important;
          }
          .card-section > div:nth-child(2) {
            flex-direction: column !important;
            gap: 0.8rem !important;
            align-items: center !important;
            justify-content: center !important;
            width: 100% !important;
          }
          .card-section > div:nth-child(2) > div:first-child {
            width: 280px !important;
            min-width: 280px !important;
            height: 45px !important;
          }
          .card-section > div:nth-child(2) > div:last-child {
            transform: scale(0.9) !important;
            transform-origin: center center !important;
          }
          .control-buttons {
            gap: 0.4rem !important;
          }
          .control-buttons button {
            min-width: 70px !important;
            font-size: 0.85rem !important;
            padding: 0.6rem 0.8rem !important;
            flex: 1 1 auto !important;
          }
          .hp-bar {
            height: 12px !important;
          }
          .gauge-bar {
            height: 12px !important;
          }
          .battle-log {
            max-height: 180px !important;
            padding: 0.8rem !important;
            flex: 1;
            margin-top: 0.5rem !important;
          }
          .battle-log h4 {
            font-size: 1rem !important;
            margin: 0 0 0.5rem 0 !important;
            padding-bottom: 0.3rem !important;
          }
          .battle-log p {
            font-size: 0.82rem !important;
            margin: 0.2rem 0 !important;
            padding: 0.2rem 0.4rem !important;
          }
        }
        
        @media (min-width: 601px) and (max-width: 800px) {
          .card-section > div:nth-child(2) {
            flex-direction: column !important;
            gap: 0.8rem !important;
            align-items: center !important;
            justify-content: center !important;
          }
          .card-section > div:nth-child(2) > div:first-child {
            width: 240px !important;
            min-width: 240px !important;
            height: 45px !important;
          }
          .card-section > div:nth-child(2) > div:last-child {
            transform: scale(0.95) !important;
            transform-origin: center center !important;
          }
        }
        
        @media (min-width: 801px) {
          .battle-grid {
            display: flex !important;
            flex-direction: row !important;
            gap: 2rem !important;
            margin-bottom: 1rem !important;
            align-items: flex-start !important;
            justify-content: center !important;
          }
          .card-section {
            width: 45% !important;
            max-width: 450px !important;
          }
          .card-section > div:nth-child(2) {
            flex-direction: column !important;
            gap: 0.8rem !important;
            align-items: center !important;
            justify-content: center !important;
          }
          .card-section > div:nth-child(2) > div:first-child {
            width: 300px !important;
            min-width: 300px !important;
            height: 45px !important;
          }
          .card-section > div:nth-child(2) > div:last-child {
            transform: scale(1.0) !important;
          }
        }
        
        /* デスクトップでの位置調整 */
        .overlay-message[class*="-player"] {
          top: 35%;
        }
        .overlay-message[class*="-opponent"] {
          top: 45%;
        }
        
        .overlay-message.damage {
          border-color: #f44336;
          background: linear-gradient(135deg, rgba(244, 67, 54, 0.9), rgba(139, 0, 0, 0.9));
        }
        
        .overlay-message.damage-player {
          border-color: #4CAF50;
          background: linear-gradient(135deg, rgba(76, 175, 80, 0.9), rgba(27, 94, 32, 0.9));
          border-left: 6px solid #2E7D32;
        }
        
        .overlay-message.damage-opponent {
          border-color: #f44336;
          background: linear-gradient(135deg, rgba(244, 67, 54, 0.9), rgba(139, 0, 0, 0.9));
          border-right: 6px solid #C62828;
        }
        
        .overlay-message.special {
          border-color: #FFD700;
          background: linear-gradient(135deg, rgba(255, 215, 0, 0.9), rgba(255, 140, 0, 0.9));
          color: #000;
          text-shadow: 1px 1px 2px rgba(255, 255, 255, 0.5);
          animation: overlayFadeIn 0.7s ease-out, pulse 1.5s infinite;
        }
        
        .overlay-message.special-player {
          border-color: #4CAF50;
          background: linear-gradient(135deg, rgba(76, 175, 80, 0.9), rgba(255, 215, 0, 0.9));
          color: #000;
          text-shadow: 1px 1px 2px rgba(255, 255, 255, 0.8);
          animation: overlayFadeIn 0.7s ease-out, pulse 1.5s infinite;
          border-left: 6px solid #2E7D32;
          box-shadow: 0 0 20px rgba(76, 175, 80, 0.6);
        }
        
        .overlay-message.special-opponent {
          border-color: #f44336;
          background: linear-gradient(135deg, rgba(244, 67, 54, 0.9), rgba(255, 140, 0, 0.9));
          color: #fff;
          text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.8);
          animation: overlayFadeIn 0.7s ease-out, pulse 1.5s infinite;
          border-right: 6px solid #C62828;
          box-shadow: 0 0 20px rgba(244, 67, 54, 0.6);
        }
        
        .overlay-message.healing {
          border-color: #4CAF50;
          background: linear-gradient(135deg, rgba(76, 175, 80, 0.9), rgba(27, 94, 32, 0.9));
        }
        
        .overlay-message.healing-player {
          border-color: #4CAF50;
          background: linear-gradient(135deg, rgba(76, 175, 80, 0.9), rgba(27, 94, 32, 0.9));
          border-left: 6px solid #2E7D32;
          box-shadow: 0 0 15px rgba(76, 175, 80, 0.5);
        }
        
        .overlay-message.healing-opponent {
          border-color: #8BC34A;
          background: linear-gradient(135deg, rgba(139, 195, 74, 0.9), rgba(51, 105, 30, 0.9));
          border-right: 6px solid #689F38;
          box-shadow: 0 0 15px rgba(139, 195, 74, 0.5);
        }
        
        .overlay-message.normal {
          border-color: #2196F3;
          background: linear-gradient(135deg, rgba(33, 150, 243, 0.9), rgba(13, 71, 161, 0.9));
        }
        
        .overlay-message.normal-player {
          border-color: #2196F3;
          background: linear-gradient(135deg, rgba(33, 150, 243, 0.9), rgba(13, 71, 161, 0.9));
          border-left: 6px solid #1976D2;
        }
        
        .overlay-message.normal-opponent {
          border-color: #FF9800;
          background: linear-gradient(135deg, rgba(255, 152, 0, 0.9), rgba(230, 81, 0, 0.9));
          border-right: 6px solid #F57C00;
        }
      `}</style>
      {/* ナビゲーションボタン */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'flex-start', 
        gap: '0.5rem',
        marginBottom: '0.5rem' 
      }}>
        <button
          className="back-button"
          onClick={onBack}
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: 'transparent',
            color: 'var(--foreground)',
            border: '2px solid var(--foreground)',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '0.9rem'
          }}
        >
          ← 戻る
        </button>
        <button
          className="home-button"
          onClick={onBack}
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: 'transparent',
            color: 'var(--foreground)',
            border: '2px solid var(--foreground)',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '0.9rem'
          }}
        >
          🏠 ホーム
        </button>
      </div>
      
      {/* ヘッダー */}
      <div className="battle-header" style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        marginBottom: '1rem' 
      }}>
        <h2 style={{ fontSize: '1.8rem', fontWeight: 'bold', margin: 0 }}>
          ⚔️ 日本酒バトル
        </h2>
      </div>

      {/* コントロールエリア（上部に移動） */}
      <div className="battle-controls-top" style={{ 
        textAlign: 'center',
        marginBottom: '1rem'
      }}>
        <div style={{
          padding: '1rem',
          backgroundColor: '#f5f5f5',
          borderRadius: '8px',
          marginBottom: '0.5rem',
          maxWidth: '500px',
          margin: '0 auto 0.5rem',
          minHeight: '120px'
        }}>
          <h4 style={{ 
            margin: '0 0 0.8rem 0',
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
            {' '}
            <span style={{
              color: '#666',
              fontSize: '0.8rem',
              fontWeight: 'normal'
            }}>
              ターン数: {turnCount}
            </span>
          </h4>
          
          {!battleState.isGameOver && battleState.turn === 'player' && (
            <div className="control-buttons" style={{ 
              display: 'flex', 
              justifyContent: 'center',
              gap: '0.6rem',
              flexWrap: 'wrap'
            }}>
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
                  fontSize: '0.95rem',
                  fontWeight: 'bold',
                  minWidth: '85px',
                  flex: '1 1 auto'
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
                  fontSize: '0.95rem',
                  fontWeight: 'bold',
                  boxShadow: playerSpecialGauge >= 100 ? '0 0 15px #FFD700' : 'none',
                  animation: playerSpecialGauge >= 100 ? 'pulse 1.5s infinite' : 'none',
                  minWidth: '85px',
                  flex: '1 1 auto'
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
                  fontSize: '0.95rem',
                  fontWeight: 'bold',
                  minWidth: '85px',
                  flex: '1 1 auto'
                }}
              >
                💚 回復
              </button>
            </div>
          )}
        </div>
      </div>

      {/* バトルフィールド（プレイヤーと相手を縦並び） */}
      <div className="battle-grid" style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '1.5rem',
        alignItems: 'center',
        marginBottom: '1rem',
        flex: '0 0 auto'
      }}>
        {/* プレイヤーカード */}
        <div className="player-section card-section" style={{ 
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center'
        }}>
          <h3 style={{ marginBottom: '0.3rem', color: '#4CAF50', fontSize: '1.1rem' }}>あなたの酒</h3>
          
          {/* HP・ゲージとカードを横並びに */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            width: '100%',
            justifyContent: 'center'
          }}>
            {/* HP・酔いゲージ部分 */}
            <div style={{ 
              width: '200px',
              minWidth: '200px',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.4rem'
            }}>
              {/* HP と 酔いゲージを横並びに */}
              <div style={{
                display: 'flex',
                gap: '0.3rem',
                alignItems: 'center'
              }}>
                {/* HPゲージ */}
                <div style={{ flex: '1' }}>
                  <div className="hp-bar" style={{
                    width: '100%',
                    height: '12px',
                    backgroundColor: '#e0e0e0',
                    borderRadius: '6px',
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
                </div>
                
                {/* 酔いゲージ */}
                <div style={{ flex: '1' }}>
                  <div className="gauge-bar" style={{
                    width: '100%',
                    height: '12px',
                    backgroundColor: '#333',
                    borderRadius: '6px',
                    overflow: 'hidden',
                    position: 'relative',
                    border: '1px solid #FFD700'
                  }}>
                    <div style={{
                      width: `${playerSpecialGauge}%`,
                      height: '100%',
                      background: playerSpecialGauge >= 100 
                        ? 'linear-gradient(90deg, #FFD700, #FFA500, #FF6347)' 
                        : 'linear-gradient(90deg, #4169E1, #0000FF)',
                      transition: 'width 0.5s ease',
                      boxShadow: playerSpecialGauge >= 100 ? '0 0 8px #FFD700' : 'none'
                    }}></div>
                  </div>
                </div>
              </div>
              
              {/* ラベル表示 */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.65rem',
                fontWeight: 'bold'
              }}>
                <span style={{ color: '#ddd' }}>
                  HP: {battleState.playerHp}/{playerMaxHp}
                </span>
                <span style={{ 
                  color: playerSpecialGauge >= 100 ? '#FFD700' : '#ddd'
                }}>
                  {playerSpecialGauge >= 100 ? '🔥READY!' : `酔い:${playerSpecialGauge}`}
                </span>
              </div>
            </div>
            
            {/* カード部分 */}
            <div style={{ 
              transform: 'scale(1.0)',
              display: 'flex',
              justifyContent: 'center'
            }}>
              <SakeCardComponent card={playerCard} showStats={false} />
            </div>
          </div>
        </div>

        {/* 相手カード */}
        <div className="opponent-section card-section" style={{ 
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center'
        }}>
          <h3 style={{ marginBottom: '0.3rem', color: '#f44336', fontSize: '1.1rem' }}>相手の酒</h3>
          
          {/* HP・ゲージとカードを横並びに */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            width: '100%',
            justifyContent: 'center'
          }}>
            {/* HP・酔いゲージ部分 */}
            <div style={{ 
              width: '200px',
              minWidth: '200px',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.4rem'
            }}>
              {/* HP と 酔いゲージを横並びに */}
              <div style={{
                display: 'flex',
                gap: '0.3rem',
                alignItems: 'center'
              }}>
                {/* HPゲージ */}
                <div style={{ flex: '1' }}>
                  <div style={{
                    width: '100%',
                    height: '12px',
                    backgroundColor: '#e0e0e0',
                    borderRadius: '6px',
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
                </div>
                
                {/* 酔いゲージ */}
                <div style={{ flex: '1' }}>
                  <div style={{
                    width: '100%',
                    height: '12px',
                    backgroundColor: '#333',
                    borderRadius: '6px',
                    overflow: 'hidden',
                    position: 'relative',
                    border: '1px solid #FF4500'
                  }}>
                    <div style={{
                      width: `${opponentSpecialGauge}%`,
                      height: '100%',
                      background: opponentSpecialGauge >= 100 
                        ? 'linear-gradient(90deg, #FF4500, #FF6347, #DC143C)' 
                        : 'linear-gradient(90deg, #8B0000, #DC143C)',
                      transition: 'width 0.5s ease',
                      boxShadow: opponentSpecialGauge >= 100 ? '0 0 8px #FF4500' : 'none'
                    }}></div>
                  </div>
                </div>
              </div>
              
              {/* ラベル表示 */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.65rem',
                fontWeight: 'bold'
              }}>
                <span style={{ color: '#ddd' }}>
                  HP: {battleState.opponentHp}/{opponentMaxHp}
                </span>
                <span style={{ 
                  color: opponentSpecialGauge >= 100 ? '#FF4500' : '#ddd'
                }}>
                  {opponentSpecialGauge >= 100 ? '⚠️READY!' : `酔い:${opponentSpecialGauge}`}
                </span>
              </div>
            </div>
            
            {/* カード部分 */}
            <div style={{ 
              transform: 'scale(1.0)',
              display: 'flex',
              justifyContent: 'center'
            }}>
              <SakeCardComponent card={opponentCard} showStats={false} />
            </div>
          </div>
        </div>
      </div>

      {/* バトルログ */}
      <div 
        ref={battleLogRef}
        className="battle-log"
        style={{
          backgroundColor: '#f9f9f9',
          border: '1px solid #ddd',
          borderRadius: '8px',
          padding: '1rem',
          maxHeight: '220px',
          minHeight: '150px',
          overflowY: 'auto',
          scrollBehavior: 'smooth',
          flex: '1 1 auto'
        }}
      >
        <h4 style={{ 
          margin: '0 0 0.8rem 0',
          color: '#333',
          fontWeight: 'bold',
          fontSize: '1rem',
          position: 'sticky',
          top: '0',
          backgroundColor: '#f9f9f9',
          paddingBottom: '0.4rem',
          borderBottom: '1px solid #ddd'
        }}>📜 バトルログ</h4>
        <div style={{ paddingTop: '0.4rem' }}>
          {battleState.battleLog.map((log, index) => {
            // 奥義や必殺技のログかどうかを判定
            const isUltimate = log.includes('🔥🔥🔥') && log.includes('奥義');
            const isSpecial = log.includes('💥💥') || log.includes('⚡⚡');
            const isLatest = index === battleState.battleLog.length - 1;
            
            // 背景色を決定
            let backgroundColor = 'transparent';
            let color = '#333';
            let fontWeight = 'normal';
            
            if (isLatest) {
              backgroundColor = '#e8f5e8';
              color = '#2e7d32';
              fontWeight = 'bold';
            } else if (isUltimate) {
              backgroundColor = '#fff3cd'; // 奥義は黄色い背景
              color = '#856404';
              fontWeight = 'bold';
            } else if (isSpecial) {
              backgroundColor = '#f8d7da'; // 必殺技は薄い赤背景
              color = '#721c24';
              fontWeight = 'bold';
            }
            
            return (
              <p key={index} style={{ 
                margin: '0.2rem 0', 
                fontSize: '0.85rem',
                padding: '0.2rem 0.4rem',
                borderRadius: '4px',
                backgroundColor,
                color,
                fontWeight,
                transition: 'all 0.3s ease',
                lineHeight: '1.3'
              }}>
                {log}
              </p>
            );
          })}
        </div>
      </div>
      
      {/* オーバーレイメッセージ */}
      {overlayMessage && (
        <div className={`overlay-message ${overlayMessageType}`}>
          {overlayMessage}
        </div>
      )}
    </div>
  );
}
