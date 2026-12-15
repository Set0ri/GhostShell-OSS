'use strict';

// One controller per companion. The shared pack catalog always describes both looks.
class RubyWardrobe {
  static create(shell) {
    if (shell?.assetDir !== 'ruby_pastoral_hd') return null;
    const { clips, motion } = shell.capabilities || {};
    if (!['skirt_on', 'skirt_off', 'leotard_idle'].every(key =>
      clips?.[key] === key + '.gif' && motion?.durations?.[clips[key]] > 0)) return null;
    return new RubyWardrobe(clips);
  }

  constructor(clips) {
    this.clips = clips;
    this.off = false;
    this.preview = false;
    this.pending = null;
    this.plan = [];
    this.danceNext = true;
    this.cooldown = 4 + Math.floor(Math.random() * 4);
  }

  // Only spend a decision on the routine when Ruby can safely stand on the floor.
  choose(p) {
    if (p.isPinned || p.isDragging || p.isAttentiveHold || p.isSnoozed || p.isZenMode ||
        p.qaHoldMode || p.cadenceMode === 'Mute' || p.customActionHoldRemainingMs > 0 ||
        p.surfaceRoute || p.frontFlight || p.stackCarrier || p.neighborArc ||
        !['idle', 'walk', 'run', 'sit', 'cheer'].includes(p.state)) return null;
    if (this.off) return this.plan.shift() || 'skirt_on';
    if (p.cadenceMode === 'Chill' || --this.cooldown > 0) return null;
    return 'skirt_off';
  }

  planActivities() {
    const available = names => names.map(name => 'leotard_' + name).filter(k => this.clips[k]);
    const everyday = available(['read', 'drink', 'check_phone', 'cherry_bite', 'think', 'wave',
      'wake_stretch', 'yawn', 'sit', 'kneel', 'laugh', 'hair_tuck', 'pendant_touch', 'hands_on_hips']);
    const performance = available(['hip_sway', 'overhead_dance', 'rear_bounce', 'strut',
      'over_shoulder', 'beckon', 'wink', 'blush', 'kiss', 'heart_hug', 'lean_forward', 'peek']);
    const take = pool => pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const count = Math.min(everyday.length, 2 + Math.floor(Math.random() * 2));
    this.plan = Array.from({ length: count }, () => take(everyday));
    if (performance.length) this.plan.push(take(performance));
    this.plan.push(this.danceNext && this.clips.skirt_on_and_dance ? 'skirt_on_and_dance' : 'skirt_on');
  }

  // Translate manual commands as well as autonomous choices. A later command,
  // including a drag, supersedes a queued request. Labs previews stay literal.
  request(action, options) {
    this.pending = null;
    this.preview = typeof action === 'string' && action.startsWith('clip_');
    if (this.preview || typeof action !== 'string') return action;
    const file = this.clips[action.toLowerCase()];
    if (typeof file !== 'string') return action;
    const key = file.slice(0, -4);
    if (key === 'skirt_off') return this.off ? 'leotard_idle' : key;
    if (key === 'skirt_on' && !this.off) return 'Stand';
    const dressing = key === 'skirt_on' || key === 'skirt_on_and_dance';
    if (dressing || key.startsWith('leotard_')) {
      if (this.off) return key;
      this.pending = { action: key, options };
      return 'skirt_off';
    }
    // Movement, environmental reactions and sleep use the normal physics path.
    if (!this.off || /^(idle|walk|run|sit|sleep|dash|jump|fall|landing|dragged|resist|climb|grab|cling|pull_up|ledge|ceiling|crawl|wall|balloon|descend|float)(_|$)/.test(key)) return action;
    const variant = 'leotard_' + key;
    if (this.clips[variant]) return variant;
    this.pending = { action, options };
    return 'skirt_on';
  }

  // The combined cut has a five-second change followed by a separate dance.
  // A manual command during that dance should find Ruby already dressed.
  advance(p) {
    if (this.off && !this.preview && p.currentActionName === 'skirt_on_and_dance' &&
        p.customActionHoldRemainingMs <= p.getActionHoldDurationMs('skirt_on_and_dance') - p.getActionHoldDurationMs('skirt_on')) {
      this.finish('skirt_on_and_dance');
    }
  }

  // Commit only at the end of the matching change. No wall-clock callbacks
  // survive a throw, different action, or switch to another shell.
  finish(key) {
    const next = this.pending;
    this.pending = null;
    if (this.preview) {
      this.preview = false;
      return null;
    }
    if (key === 'skirt_off') {
      this.off = true;
      this.planActivities();
      if (next) this.plan = this.plan.filter(k => k !== next.action);
      return next;
    }
    if (this.off && (key === 'skirt_on' || key === 'skirt_on_and_dance')) {
      this.off = false;
      this.plan = [];
      this.danceNext = key !== 'skirt_on_and_dance';
      this.cooldown = 7 + Math.floor(Math.random() * 5);
      return next;
    }
    return null;
  }

  display(file) {
    if (!this.off || this.preview || file.startsWith('leotard_') ||
        file === 'skirt_on.gif' || file === 'skirt_on_and_dance.gif') return file;
    const key = file.slice(0, -4);
    if (this.clips['leotard_' + key]) return this.clips['leotard_' + key];
    const fallback = {
      jump: 'jump_front', fall: 'fall_front', landing: 'landing_front', dash: 'run',
      climb: 'ledge_dangle', ceiling: 'ledge_dangle', dragged: 'ledge_dangle', crawl: 'kneel'
    };
    return this.clips['leotard_' + (fallback[key] || key)] || this.clips.leotard_idle;
  }
}

if (typeof module !== 'undefined') module.exports = RubyWardrobe;
