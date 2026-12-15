'use strict';

// Serialize desktop advances across both windows. Studio's deliberate single
// steps share the queue but are independent of which stage is visible.
class StageTicks {
  constructor() {
    this.tail = Promise.resolve();
    this.generation = 0;
    this.ticket = 0;
    this.needsSnapshot = false;
  }

  transfer() {
    this.generation++;
  }

  advance(bridge, params, isOwner) {
    const generation = this.generation;
    const current = () => !isOwner || (generation === this.generation && isOwner());
    const resync = async () => {
      if (!current()) return null;
      const frame = await bridge.call('engine.get_snapshots');
      if (!current()) return null;
      this.needsSnapshot = false;
      return { ...frame, stage_gap: true };
    };
    const work = this.tail.then(async () => {
      if (!current()) return null;
      if (this.needsSnapshot) return resync();
      const stage_receipt = ++this.ticket;
      const existing = bridge.proc;
      const pending = bridge.call('engine.tick', { ...params, stage_receipt });
      const connection = existing || bridge.proc;
      let frame;
      try {
        frame = await pending;
      } catch (error) {
        try {
          if (!connection || connection !== bridge.proc) throw error;
          const receipt = await bridge.call('bridge.recover_stage_tick', { stage_receipt });
          frame = JSON.parse(receipt).result;
          if (!frame) throw error;
        } catch {
          this.needsSnapshot = true;
          return resync();
        }
      }
      return current() ? frame : null;
    });
    this.tail = work.catch(() => {});
    return work;
  }
}

module.exports = { StageTicks };
