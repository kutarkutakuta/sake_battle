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
  
  // 吁E��レーバ�Eのボ�Eナス計算（フレーバ�E値 / 5.0 で正規化�E�E
  const flavorMultipliers = {
    華めE��: f.f1 / 5.0,
    芳醁E f.f2 / 5.0,
    重厚: f.f3 / 5.0,
    穏やぁE f.f4 / 5.0,
    ドライ: f.f5 / 5.0,
    軽快: f.f6 / 5.0
  };

  return {
    // 攻撁E��ボ�Eナス
    attackBonus: 
      flavorMultipliers.華めE�� * 0.3 +  // 攻撁E�EↁE
      flavorMultipliers.芳醁E* 0.15 +   // 攻撁E�E
      flavorMultipliers.ドライ * 0.15 + // 攻撁E�E
      flavorMultipliers.軽快 * 0.15,    // 攻撁E�E
    
    // 防御力�Eーナス
    defenseBonus:
      flavorMultipliers.芳醁E* 0.3 +    // 防御↑�E
      flavorMultipliers.重厚 * 0.45 +   // 防御↑�EↁE
      flavorMultipliers.穏やぁE* 0.15 - // 防御ↁE
      flavorMultipliers.華めE�� * 0.1 -  // 防御ↁE
      flavorMultipliers.ドライ * 0.1 -  // 防御ↁE
      flavorMultipliers.軽快 * 0.2,     // 防御↓�E
    
    // HP ボ�Eナス
    hpBonus:
      flavorMultipliers.芳醁E* 0.2 +    // HPↁE
      flavorMultipliers.重厚 * 0.3,     // HP↑�E
    
    // 回復力�Eーナス
    healingBonus:
      flavorMultipliers.穏やぁE* 0.5,   // 回復ↁE
    
    // 特殊技発動率
    specialRate:
      flavorMultipliers.華めE�� * 0.15 + // 技発動率ↁE
      flavorMultipliers.ドライ * 0.25,  // 技発動率↑�E
    
    // 先制玁E�Eーナス
    speedBonus:
      flavorMultipliers.軽快 * 0.2      // 先制玁E�E
  };
};

export default function BattleArena({ 
  playerCard, 
  opponentCard, 
  onBattleEnd, 
  onBack 
}: BattleArenaProps) {
  // レスポンシブ対応�Eための画面サイズ検�E
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // フレーバ�Eボ�Eナスを適用した初期HP計箁E
  const playerBonus = getFlavorBonus(playerCard);
  const opponentBonus = getFlavorBonus(opponentCard);
  
  const playerMaxHp = Math.round(playerCard.hp * (1.0 + playerBonus.hpBonus)); // 基本HPを等倍に�E�E.2ↁE.0�E�E
  const opponentMaxHp = Math.round(opponentCard.hp * (1.0 + opponentBonus.hpBonus)); // 基本HPを等倍に�E�E.2ↁE.0�E�E
  
  // 先制判定にフレーバ�Eボ�Eナスを適用
  const playerSpeed = playerCard.speed * (1 + playerBonus.speedBonus);
  const opponentSpeed = opponentCard.speed * (1 + opponentBonus.speedBonus);
  
  const [battleState, setBattleState] = useState<BattleState>({
    playerCard,
    opponentCard,
    playerHp: playerMaxHp,
    opponentHp: opponentMaxHp,
    turn: playerSpeed >= opponentSpeed ? 'player' : 'opponent',
    battleLog: [`バトル開始！E${playerCard.name} vs ${opponentCard.name}`],
    isGameOver: false
  });

  const [isAnimating, setIsAnimating] = useState(false);
  const [turnCount, setTurnCount] = useState(1);
  const [playerSpecialGauge, setPlayerSpecialGauge] = useState(0); // 忁E��技ゲージ�E�E-100�E�E
  const [opponentSpecialGauge, setOpponentSpecialGauge] = useState(0); // 忁E��技ゲージ�E�E-100�E�E
  const battleLogRef = useRef<HTMLDivElement>(null);

  const calculateDamage = (attacker: SakeCard, defender: SakeCard, isSpecialMove: boolean = false): { damage: number; isSpecial: boolean; evaded: boolean } => {
    const attackerBonus = getFlavorBonus(attacker);
    const defenderBonus = getFlavorBonus(defender);
    
    const enhancedAttack = attacker.attack * (1 + attackerBonus.attackBonus);
    const enhancedDefense = defender.defense * (1 + defenderBonus.defenseBonus);
    const evasionChance = defender.evasion / 200; // 最大50%回避
    
    // 忁E��技ゲージからの忁E��技か通常の確玁E��E��技かを判宁E
    let isSpecialAttack = isSpecialMove;
    if (!isSpecialMove) {
      const baseSpecialRate = 0.15; // 基本15%の忁E��技発動率
      const totalSpecialRate = baseSpecialRate + attackerBonus.specialRate;
      isSpecialAttack = Math.random() < totalSpecialRate;
    }
    
    const specialMultiplier = isSpecialAttack ? (isSpecialMove ? 2.0 : 1.3) : 1.0; // ゲージ忁E��技は2.0倍、E��常忁E��技は1.3倁E
    
    // 回避判定（忁E��技ゲージ技は回避不可�E�E
    if (!isSpecialMove && Math.random() < evasionChance) {
      return { damage: 0, isSpecial: false, evaded: true }; // 回避
    }
    
    // ダメージ計算（防御力で軽減！E チE��ポアチE�E
    const baseDamage = enhancedAttack * specialMultiplier * 1.0; // ダメージを�Eに戻す！E.8ↁE.0�E�E
    const damage = Math.max(1, Math.round(baseDamage - (enhancedDefense * 0.3))); // 防御効果を下げる！E.4ↁE.3�E�E
    
    return { damage, isSpecial: isSpecialAttack, evaded: false };
  };

  const getAttackSkillName = (card: SakeCard): string => {
    // フレーバ�Eチャート�E最も高い値に基づぁE��技名を決宁E
    const flavors = {
      華めE��: card.flavorChart.f1,
      芳醁E card.flavorChart.f2,
      重厚: card.flavorChart.f3,
      穏やぁE card.flavorChart.f4,
      ドライ: card.flavorChart.f5,
      軽快: card.flavorChart.f6
    };

    const maxFlavor = Object.entries(flavors).reduce((a, b) => 
      a[1] > b[1] ? a : b
    );

    const skillNames = {
      華めE��: ['花吹雪', '桜�EぁE, '華麗撃', '花嵁E, '雁E��'],
      芳醁E ['香撃', '芳香波', '重打', '香風', '醸撁E],
      重厚: ['地砕き', '鉁E��E, '重撃', '山崩ぁE, '重拳'],
      穏やぁE ['波勁E, '安らぁE, '癒撃', '和拳', '静撃'],
      ドライ: ['刁E��', '斬撁E, '辛撃', '鋭撁E, '快斬'],
      軽快: ['迁E��', 'スチE��チE, '連扁E, 'リズム撁E, '突撃']
    };

    const flavorKey = maxFlavor[0] as keyof typeof skillNames;
    const skills = skillNames[flavorKey];
    let skillName = skills[Math.floor(Math.random() * skills.length)];
    
    // タグがある場合�E30%の確玁E��タグを技名に混ぜる
    if (card.tags && card.tags.length > 0 && Math.random() < 0.3) {
      const randomTag = card.tags[Math.floor(Math.random() * card.tags.length)];
      skillName = `${randomTag}${skillName}`;
    }
    
    return skillName;
  };

  const getSpecialAttackName = (card: SakeCard): string => {
    // 忁E��技は通常技よりも派手で長ぁE��剁E
    const flavors = {
      華めE��: card.flavorChart.f1,
      芳醁E card.flavorChart.f2,
      重厚: card.flavorChart.f3,
      穏やぁE card.flavorChart.f4,
      ドライ: card.flavorChart.f5,
      軽快: card.flavorChart.f6
    };

    const maxFlavor = Object.entries(flavors).reduce((a, b) => 
      a[1] > b[1] ? a : b
    );

    const specialSkillNames = {
      華めE��: ['絢爛豪華・十E��桜乱舁E, '雁E��絶技・花鳥風月斬', '華麗究極・桜花絢爛撃', '花舞極意�E春嵐怒涁E, '美技秘伝�E雁E��舞踏剣'],
      芳醁E ['深淵秘技・香りの竜王撁E, '馥郁奥義・芳香烈風波', '濁E��極技・醸造神髁E��', '香気秘伝�E十E��香風', '芳醁E��極・深遠香撃'],
      重厚: ['大地奥義・山河大地砕き', '鉁E��秘技・不動金剛撁E, '重厚究極・泰山圧頂拳', '堂、E��意�E天地鳴動撃', '重撃秘伝�E巌流島砕き'],
      穏やぁE ['静寂奥義・忁E��波動撃', '安らぎ秘技・和魂洋才拳', '穏やか究極・静寂無音撁E, '和み極意�E平安鎮魂波', '癒技秘伝�E安らぎ�E風'],
      ドライ: ['辛口奥義・一刀両断斬', '鋭利秘技・神速無双撃', 'ドライ究極・鋭角閃光斬', '刁E��味極意�E瞬殺一閁E, '辛撃秘伝�Eスパッと斬撁E],
      軽快: ['疾風奥義・風林火山撁E, '軽快秘技・神速連撁E�E', '軽めE��究極・疾風迁E��斬', 'スピ�Eド極意�E光速突撃', '軽撁E��伝�E風のごとぁE]
    };

    const flavorKey = maxFlavor[0] as keyof typeof specialSkillNames;
    const skills = specialSkillNames[flavorKey];
    let skillName = skills[Math.floor(Math.random() * skills.length)];
    
    // タグがある場合�E50%の確玁E��タグを技名に混ぜる�E�忁E��技なので確玁E��め�E�E
    if (card.tags && card.tags.length > 0 && Math.random() < 0.5) {
      const randomTag = card.tags[Math.floor(Math.random() * card.tags.length)];
      // 忁E��技の場合�E「【タグ名】技名」とぁE��形式にする
      skillName = `、E{randomTag}、E{skillName}`;
    }
    
    return skillName;
  };

  const getUltimateSkillName = (card: SakeCard): string => {
    // 忁E��技ゲージ技は最も豪華で長ぁE��剁E
    const flavors = {
      華めE��: card.flavorChart.f1,
      芳醁E card.flavorChart.f2,
      重厚: card.flavorChart.f3,
      穏やぁE card.flavorChart.f4,
      ドライ: card.flavorChart.f5,
      軽快: card.flavorChart.f6
    };

    const maxFlavor = Object.entries(flavors).reduce((a, b) => 
      a[1] > b[1] ? a : b
    );

    const ultimateSkillNames = {
      華めE��: ['🌸究極奥義【絢爛桜花・極楽流E��乱舞】🌸', '💖最終秘技【雅美絶世�E十E��桜吹雪】💁E, '🎭終極義技【華麗絶倫・丁E��鏡幻想曲】🎭'],
      芳醁E ['🍶究極奥義【�E造神域・丁E��熟�E爁E��拳】🍶', '🌟最終秘技【芳醁E��致・香気無限大波動】🌁E, '💫終極義技【深淵覚�E・香りの宁E��創世】💫'],
      重厚: ['⛰�E�究極奥義【大地霁E��・山河一体大粉砕】⛰�E�E, '🗿最終秘技【鉄壁無敵・不動明王金剛拳】🗿', '💎終極義技【重厚極限�E泰山北斗神拳】💁E],
      穏やぁE ['🕊�E�究極奥義【静寂涁E��E�E忁E��宁E��波動】🕊︁E, '☯�E�最終秘技【安らぎ無限�E和魂究極治癒】☯�E�E, '🌸終極義技【穏やか�E高�E平安極楽流E��】🌸'],
      ドライ: ['⚡究極奥義【辛口絶技・瞬殺無双一閁E��】⚡', '🗡�E�最終秘技【鋭利極限�E神速�E速趁E��撃】🗡�E�E, '💥終極義技【ドライ至上�E刁E��次允E��撁E��💥'],
      軽快: ['🌪�E�究極奥義【疾風神速�E風林火山連舞】🌪�E�E, '⚡最終秘技【軽快無限�E光速時空突破撁E��⚡', '🌀終極義技【スピ�Eド�E高�E風神雷神�E踏】🌀']
    };

    const flavorKey = maxFlavor[0] as keyof typeof ultimateSkillNames;
    const skills = ultimateSkillNames[flavorKey];
    let skillName = skills[Math.floor(Math.random() * skills.length)];
    
    // タグがある場合�E70%の確玁E��タグを技名に混ぜる�E�究極奥義なので確玁E��高！E
    if (card.tags && card.tags.length > 0 && Math.random() < 0.7) {
      const randomTag = card.tags[Math.floor(Math.random() * card.tags.length)];
      // 究極奥義の場合�E技名�E最初�E【】�Eにタグを挿入
      skillName = skillName.replace(/、E, `、E{randomTag}・`);
    }
    
    return skillName;
  };

  const getHealSkillName = (card: SakeCard): string => {
    // フレーバ�Eチャート�E最も高い値に基づぁE��回復技名を決宁E
    const flavors = {
      華めE��: card.flavorChart.f1,
      芳醁E card.flavorChart.f2,
      重厚: card.flavorChart.f3,
      穏やぁE card.flavorChart.f4,
      ドライ: card.flavorChart.f5,
      軽快: card.flavorChart.f6
    };

    const maxFlavor = Object.entries(flavors).reduce((a, b) => 
      a[1] > b[1] ? a : b
    );

    const healSkillNames = {
      華めE��: ['花の癒し', '桜�E祝禁E, '華美なる回復', '花園�E恵み', '雁E��再生'],
      芳醁E ['香りの治癁E, '芳醁E��回復', '深淵の癒し', '馥郁たる回復', '濁E��な治癁E],
      重厚: ['大地の癒し', '鉁E���E再生', '重厚な回復', '山の恵み', '堂、E��る治癁E],
      穏やぁE ['静寂�E癒し', '安らぎ�E回復', '穏やかなる治癁E, '和みの再生', '忁E��らぐ治癁E],
      ドライ: ['鋭利な治癁E, 'キレ味の回復', '辛口の癒し', '鋭角治癁E, 'スパッと回復'],
      軽快: ['疾風の癒し', '軽めE��な回復', '風の治癁E, '軽快なる�E甁E, 'スピ�Eド治癁E]
    };

    const flavorKey = maxFlavor[0] as keyof typeof healSkillNames;
    const skills = healSkillNames[flavorKey];
    let skillName = skills[Math.floor(Math.random() * skills.length)];
    
    // タグがある場合�E25%の確玁E��タグを技名に混ぜる�E�回復技なので確玁E��め�E�E
    if (card.tags && card.tags.length > 0 && Math.random() < 0.25) {
      const randomTag = card.tags[Math.floor(Math.random() * card.tags.length)];
      skillName = `${randomTag}${skillName}`;
    }
    
    return skillName;
  };

  const opponentTurn = useCallback(() => {
    if (battleState.isGameOver || isAnimating) return;
    
    setIsAnimating(true);
    
    // AI判宁E 忁E��技ゲージが満タンなめE0%の確玁E��忁E��技、HPが低い時�E回復、そぁE��なければ攻撁E
    const shouldUseUltimate = opponentSpecialGauge >= 100 && Math.random() < 0.7;
    const shouldHeal = !shouldUseUltimate && battleState.opponentHp < opponentMaxHp * 0.25 && opponentCard.healing > 40;
    
    if (shouldUseUltimate) {
      // 忁E��技ゲージ技を使用
      const attackResult = calculateDamage(opponentCard, playerCard, true);
      const skillName = getUltimateSkillName(opponentCard);
      setOpponentSpecialGauge(0); // ゲージリセチE��
      setBattleState(prev => {
        const newPlayerHp = Math.max(0, prev.playerHp - attackResult.damage);
        const logMessage = `🔥🔥🔥 ${opponentCard.name}の奥義、E{skillName}》炸裂！E��E��E${attackResult.damage}ダメージ�E�🔥🔥🔥`;
        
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
      const healAmount = Math.round(enhancedHealing * 0.4); // 回復量を削減！E.6ↁE.4�E�E
      const healSkillName = getHealSkillName(opponentCard);
      
      // 相手�E回復時もゲージが減封E
      setOpponentSpecialGauge(prev => Math.max(0, prev - 3)); // 回復時�E3減少！EↁE�E�E
      
      setBattleState(prev => {
        const opponentMaxHp = Math.round(opponentCard.hp * (1.0 + opponentBonus.hpBonus)); // 基本HPを等倍に
        const newOpponentHp = Math.min(opponentMaxHp, prev.opponentHp + healAmount);
        const actualHeal = newOpponentHp - prev.opponentHp;
        
        return {
          ...prev,
          opponentHp: newOpponentHp,
          turn: 'player',
          battleLog: [...prev.battleLog, `${opponentCard.name}の${healSkillName}�E�E${actualHeal}HP回復した�E�`]
        };
      });
      setTurnCount(prev => prev + 1);
    } else {
      const attackResult = calculateDamage(opponentCard, playerCard);
      const skillName = attackResult.isSpecial 
        ? getSpecialAttackName(opponentCard) 
        : getAttackSkillName(opponentCard);
      
      // ゲージ増加処琁E
      if (attackResult.evaded) {
        setOpponentSpecialGauge(prev => Math.min(100, prev + 20)); // 回避された時は20増加�E�E5ↁE0�E�E
      } else {
        setOpponentSpecialGauge(prev => Math.min(100, prev + 15)); // 攻撁E��は15増加�E�E0ↁE5�E�E
      }
      
      setBattleState(prev => {
        const newPlayerHp = Math.max(0, prev.playerHp - attackResult.damage);
        let logMessage = '';
        
        if (attackResult.damage > 0) {
          if (attackResult.isSpecial) {
            logMessage = `💥💥 ${opponentCard.name}の忁E��技、E{skillName}》発動！E��E${attackResult.damage}ダメージ�E�💥💥`;
          } else {
            logMessage = `${opponentCard.name}の${skillName}�E�E${attackResult.damage}ダメージ�E�`;
          }
        } else {
          logMessage = `${opponentCard.name}の${skillName}�E�E${playerCard.name}が回避した�E�`;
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
    
    setTimeout(() => setIsAnimating(false), 600); // 1000ms ↁE600ms に短縮
  }, [battleState, isAnimating, opponentCard, playerCard, opponentSpecialGauge]);

  // オートバトル用のタイマ�E
  useEffect(() => {
    if (!battleState.isGameOver && battleState.turn === 'opponent' && !isAnimating) {
      const timer = setTimeout(() => {
        opponentTurn();
      }, 1200); // 2000ms ↁE1200ms に短縮
      return () => clearTimeout(timer);
    }
  }, [battleState.turn, battleState.isGameOver, isAnimating, opponentTurn]);

  // ゲーム終亁E��ェチE��
  useEffect(() => {
    if (battleState.playerHp <= 0 || battleState.opponentHp <= 0) {
      const winner = battleState.playerHp > 0 ? 'player' : 'opponent';
      setBattleState(prev => ({
        ...prev,
        isGameOver: true,
        winner,
        battleLog: [...prev.battleLog, `${winner === 'player' ? playerCard.name : opponentCard.name}の勝利�E�`]
      }));
      
      setTimeout(() => {
        onBattleEnd(winner, turnCount, battleState.battleLog);
      }, 2000); // 3000ms ↁE2000ms に短縮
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
    
    // ゲージ増加処琁E
    if (attackResult.evaded) {
      setPlayerSpecialGauge(prev => Math.min(100, prev + 20)); // 回避された時は20増加�E�E5ↁE0�E�E
    } else {
      setPlayerSpecialGauge(prev => Math.min(100, prev + 15)); // 攻撁E��は15増加�E�E0ↁE5�E�E
    }
    
    setBattleState(prev => {
      const newOpponentHp = Math.max(0, prev.opponentHp - attackResult.damage);
      let logMessage = '';
      
      if (attackResult.damage > 0) {
        if (attackResult.isSpecial) {
          logMessage = `⚡⚡ ${playerCard.name}の忁E��技、E{skillName}》発動！E��E${attackResult.damage}ダメージ�E�⚡⚡`;
        } else {
          logMessage = `${playerCard.name}の${skillName}�E�E${attackResult.damage}ダメージ�E�`;
        }
      } else {
        logMessage = `${playerCard.name}の${skillName}�E�E${opponentCard.name}が回避した�E�`;
      }
      
      return {
        ...prev,
        opponentHp: newOpponentHp,
        turn: newOpponentHp > 0 ? 'opponent' : prev.turn,
        battleLog: [...prev.battleLog, logMessage]
      };
    });
    
    setTurnCount(prev => prev + 1);
    setTimeout(() => setIsAnimating(false), 600); // 1000ms ↁE600ms に短縮
  };

  const playerUltimateAttack = () => {
    if (battleState.isGameOver || battleState.turn !== 'player' || isAnimating || playerSpecialGauge < 100) return;
    
    setIsAnimating(true);
    const attackResult = calculateDamage(playerCard, opponentCard, true);
    const skillName = getUltimateSkillName(playerCard);
    
    setPlayerSpecialGauge(0); // ゲージリセチE��
    
    setBattleState(prev => {
      const newOpponentHp = Math.max(0, prev.opponentHp - attackResult.damage);
      const logMessage = `🔥🔥🔥 ${playerCard.name}の奥義、E{skillName}》炸裂！E��E��E${attackResult.damage}ダメージ�E�🔥🔥🔥`;

      return {
        ...prev,
        opponentHp: newOpponentHp,
        turn: newOpponentHp > 0 ? 'opponent' : prev.turn,
        battleLog: [...prev.battleLog, logMessage]
      };
    });
    
    setTurnCount(prev => prev + 1);
    setTimeout(() => setIsAnimating(false), 600); // 1000ms ↁE600ms に短縮
  };

  const playerHeal = () => {
    if (battleState.isGameOver || battleState.turn !== 'player' || isAnimating) return;
    
    setIsAnimating(true);
    const playerBonus = getFlavorBonus(playerCard);
    const enhancedHealing = playerCard.healing * (1 + playerBonus.healingBonus);
    const healAmount = Math.round(enhancedHealing * 0.4); // 回復量を削減！E.6ↁE.4�E�E
    const healSkillName = getHealSkillName(playerCard);
    
    // 回復時�Eゲージが減封E
    setPlayerSpecialGauge(prev => Math.max(0, prev - 3)); // 回復時�E3減少！EↁE�E�E
    
    setBattleState(prev => {
      const playerMaxHp = Math.round(playerCard.hp * (1.0 + playerBonus.hpBonus)); // 基本HPを等倍に
      const newPlayerHp = Math.min(playerMaxHp, prev.playerHp + healAmount);
      const actualHeal = newPlayerHp - prev.playerHp;
      
      return {
        ...prev,
        playerHp: newPlayerHp,
        turn: 'opponent',
        battleLog: [...prev.battleLog, `${playerCard.name}の${healSkillName}�E�E${actualHeal}HP回復した�E�`]
      };
    });
    
    setTurnCount(prev => prev + 1);
    setTimeout(() => setIsAnimating(false), 600); // 1000ms ↁE600ms に短縮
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
      padding: isMobile ? '1rem' : '2rem', 
      maxWidth: '1200px', 
      margin: '0 auto',
      minHeight: '100vh',
      boxSizing: 'border-box'
    }}>
      <style>{`
        @keyframes pulse {
          0% { box-shadow: 0 0 15px #FFD700; }
          50% { box-shadow: 0 0 25px #FFD700, 0 0 35px #FF6347; }
          100% { box-shadow: 0 0 15px #FFD700; }
        }
        @media (max-width: 768px) {
          .battle-grid {
            display: flex !important;
            flex-direction: column !important;
            gap: 1rem !important;
          }
          .battle-grid > div {
            width: 100% !important;
          }
          .control-panel {
            order: 2 !important;
          }
          .player-section {
            order: 1 !important;
          }
          .opponent-section {
            order: 3 !important;
          }
        }
      `}</style>
      {/* ヘッダー */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        marginBottom: !isMobile ? '2rem' : '1rem',
        flexWrap: 'wrap',
        gap: '1rem'
      }}>
        <h2 style={{ 
          fontSize: !isMobile ? '2rem' : '1.5rem', 
          fontWeight: 'bold',
          margin: 0
        }}>
          ⚔︁E日本酒バトル
        </h2>
        <button
          onClick={onBack}
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: 'transparent',
            color: 'var(--foreground)',
            border: '2px solid var(--foreground)',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: !isMobile ? '1rem' : '0.9rem'
          }}
        >
          戻めE
        </button>
      </div>

      {/* バトルフィールチE*/}
      <div className="battle-grid" style={{
        display: 'grid',
        gridTemplateColumns: !isMobile ? '1fr 300px 1fr' : '1fr',
        gap: !isMobile ? '2rem' : '1rem',
        alignItems: 'start',
        marginBottom: !isMobile ? '2rem' : '1rem'
      }}>
        {/* プレイヤーカーチE*/}
        <div className="player-section" style={{ textAlign: 'center' }}>
          <h3 style={{ 
            marginBottom: '1rem', 
            color: '#4CAF50',
            fontSize: !isMobile ? '1.2rem' : '1rem'
          }}>あなた�E酁E/h3>
          <div style={{ marginBottom: '1rem' }}>
            <div style={{
              width: '100%',
              height: !isMobile ? '20px' : '16px',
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
            <p style={{ 
              margin: '0.5rem 0', 
              fontWeight: 'bold',
              fontSize: !isMobile ? '1rem' : '0.9rem'
            }}>
              HP: {battleState.playerHp} / {playerMaxHp}
            </p>
            
            {/* 忁E��技ゲージ */}
            <div style={{ marginTop: '0.5rem' }}>
              <div style={{
                width: '100%',
                height: !isMobile ? '15px' : '12px',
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
                fontSize: !isMobile ? '0.8rem' : '0.7rem', 
                fontWeight: 'bold',
                color: playerSpecialGauge >= 100 ? '#FFD700' : '#666'
              }}>
                {playerSpecialGauge >= 100 ? '🔥 奥義READY�E�E🔥' : `酔いゲージ: ${playerSpecialGauge}/100`}
              </p>
            </div>
          </div>
          <SakeCardComponent card={playerCard} showStats={false} />
        </div>

        {/* 中央コントロール */}
        <div className="control-panel" style={{ textAlign: 'center' }}>
          <div style={{
            padding: !isMobile ? '1rem' : '0.8rem',
            backgroundColor: '#f5f5f5',
            borderRadius: '8px',
            marginBottom: '1rem'
          }}>
            <h4 style={{ 
              margin: '0 0 0.5rem 0',
              color: '#333',
              fontWeight: 'bold',
              fontSize: !isMobile ? '1.1rem' : '1rem'
            }}>
              {battleState.isGameOver 
                ? '🏆 バトル終亁E 
                : battleState.turn === 'player' 
                  ? '🎯 あなた�Eターン' 
                  : '⏳ 相手�Eターン'
              }
            </h4>
            
            <p style={{
              margin: '0 0 1rem 0',
              color: '#666',
              fontSize: !isMobile ? '0.9rem' : '0.8rem',
              fontWeight: 'bold'
            }}>
              ターン {turnCount}
            </p>
            
            {!battleState.isGameOver && battleState.turn === 'player' && (
              <div style={{ 
                display: 'flex', 
                flexDirection: !isMobile ? 'column' : 'row',
                gap: '0.5rem',
                flexWrap: 'wrap',
                justifyContent: 'center'
              }}>
                <button
                  onClick={playerAttack}
                  disabled={isAnimating}
                  style={{
                    padding: !isMobile ? '0.75rem 1rem' : '0.6rem 0.8rem',
                    backgroundColor: isAnimating ? '#ccc' : '#f44336',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: isAnimating ? 'not-allowed' : 'pointer',
                    fontSize: !isMobile ? '1rem' : '0.9rem',
                    fontWeight: 'bold',
                    flex: !isMobile ? 'none' : '1',
                    minWidth: !isMobile ? 'auto' : '80px'
                  }}
                >
                  ⚔︁E攻撁E
                </button>
                <button
                  onClick={playerUltimateAttack}
                  disabled={isAnimating || playerSpecialGauge < 100}
                  style={{
                    padding: !isMobile ? '0.75rem 1rem' : '0.6rem 0.8rem',
                    backgroundColor: isAnimating || playerSpecialGauge < 100 ? '#666' : '#FF6347',
                    color: 'white',
                    border: playerSpecialGauge >= 100 ? '2px solid #FFD700' : 'none',
                    borderRadius: '4px',
                    cursor: isAnimating || playerSpecialGauge < 100 ? 'not-allowed' : 'pointer',
                    fontSize: !isMobile ? '1rem' : '0.9rem',
                    fontWeight: 'bold',
                    boxShadow: playerSpecialGauge >= 100 ? '0 0 15px #FFD700' : 'none',
                    animation: playerSpecialGauge >= 100 ? 'pulse 1.5s infinite' : 'none',
                    flex: !isMobile ? 'none' : '1',
                    minWidth: !isMobile ? 'auto' : '80px'
                  }}
                >
                  🔥 奥義
                </button>
                <button
                  onClick={playerHeal}
                  disabled={isAnimating}
                  style={{
                    padding: !isMobile ? '0.75rem 1rem' : '0.6rem 0.8rem',
                    backgroundColor: isAnimating ? '#ccc' : '#4CAF50',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: isAnimating ? 'not-allowed' : 'pointer',
                    fontSize: !isMobile ? '1rem' : '0.9rem',
                    fontWeight: 'bold',
                    flex: !isMobile ? 'none' : '1',
                    minWidth: !isMobile ? 'auto' : '80px'
                  }}
                >
                  💚 回復
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 相手カーチE*/}
        <div className="opponent-section" style={{ textAlign: 'center' }}>
          <h3 style={{ 
            marginBottom: '1rem', 
            color: '#f44336',
            fontSize: !isMobile ? '1.2rem' : '1rem'
          }}>相手�E酁E/h3>
          <div style={{ marginBottom: '1rem' }}>
            <div style={{
              width: '100%',
              height: !isMobile ? '20px' : '16px',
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
            <p style={{ 
              margin: '0.5rem 0', 
              fontWeight: 'bold',
              fontSize: !isMobile ? '1rem' : '0.9rem'
            }}>
              HP: {battleState.opponentHp} / {opponentMaxHp}
            </p>
            
            {/* 相手�E忁E��技ゲージ */}
            <div style={{ marginTop: '0.5rem' }}>
              <div style={{
                width: '100%',
                height: !isMobile ? '15px' : '12px',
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
                fontSize: !isMobile ? '0.8rem' : '0.7rem', 
                fontWeight: 'bold',
                color: opponentSpecialGauge >= 100 ? '#FF4500' : '#666'
              }}>
                {opponentSpecialGauge >= 100 ? '⚠�E�E奥義READY�E�E⚠�E�E : `酔いゲージ: ${opponentSpecialGauge}/100`}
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
          padding: !isMobile ? '1rem' : '0.8rem',
          maxHeight: !isMobile ? '250px' : '200px',
          overflowY: 'auto',
          scrollBehavior: 'smooth'
        }}
      >
        <h4 style={{ 
          margin: '0 0 1rem 0',
          color: '#333',
          fontWeight: 'bold',
          fontSize: !isMobile ? '1.1rem' : '1rem',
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
              fontSize: !isMobile ? '0.9rem' : '0.8rem',
              padding: !isMobile ? '0.25rem 0.5rem' : '0.2rem 0.4rem',
              borderRadius: '4px',
              backgroundColor: index === battleState.battleLog.length - 1 ? '#e8f5e8' : 'transparent',
              color: index === battleState.battleLog.length - 1 ? '#2e7d32' : '#333',
              fontWeight: index === battleState.battleLog.length - 1 ? 'bold' : 'normal',
              transition: 'all 0.3s ease',
              lineHeight: '1.4'
            }}>
              {log}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}
