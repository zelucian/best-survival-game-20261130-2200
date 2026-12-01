// Emberfall — the field journal: a small book of tasks Ash sets for
// himself while he survives the vale. One purpose: give the player
// something to aim at beyond the next night, and pay a few bonus
// points when a task is finished. The journal never touches the
// valley, the beasts, or the balance numbers — it only listens to
// events the game already produces and counts them.
//
// A quest is a title, a line of flavour, one or more goals, and a
// point reward. A goal names the kind of event it watches and how
// many of them it needs. When every goal of a quest is met the quest
// closes, its reward is paid once, and the journal remembers that it
// was paid so a reload can never pay it twice.

/** Event kinds the journal listens for. Kept as plain strings so the
 *  save shape stays readable without an import. */
const EVENT_WOOD = 'wood';
const EVENT_FIRE_BUILT = 'fire-built';
const EVENT_FIRE_FED = 'fire-fed';
const EVENT_NIGHT = 'night';
const EVENT_BUILT = 'built';
const EVENT_WOLF = 'wolf';
const EVENT_MEAL = 'meal';
const EVENT_RESCUE = 'rescue';

/** The eight entries Ash writes on the first page of his journal. */
const JOURNAL_PAGES = [
  {
    id: 'first-logs',
    title: 'First Logs',
    blurb: 'The valley gives wood freely. Take enough to start a life here.',
    reward: 20,
    goals: [{ kind: EVENT_WOOD, target: 5, have: 0 }],
  },
  {
    id: 'raise-hearth',
    title: 'Raise the Hearth',
    blurb: 'A campfire is the difference between a campsite and a home.',
    reward: 25,
    goals: [{ kind: EVENT_FIRE_BUILT, target: 1, have: 0 }],
  },
  {
    id: 'keeper-flame',
    title: 'Keeper of the Flame',
    blurb: 'A fire left alone burns down to embers. Feed it and it stays.',
    reward: 30,
    goals: [{ kind: EVENT_FIRE_FED, target: 3, have: 0 }],
  },
  {
    id: 'first-night',
    title: 'First Night Through',
    blurb: 'Live until the sun comes back. Once is enough to believe it.',
    reward: 40,
    goals: [{ kind: EVENT_NIGHT, target: 1, have: 0 }],
  },
  {
    id: 'true-homestead',
    title: 'A True Homestead',
    blurb: 'Torch, campfire, stake wall, lean-to — build the whole set.',
    reward: 60,
    goals: [{ kind: EVENT_BUILT, target: 4, have: 0 }],
  },
  {
    id: 'warden-vale',
    title: 'Warden of the Vale',
    blurb: 'Three gloomwolves driven off with the hatchet. The pack learns.',
    reward: 50,
    goals: [{ kind: EVENT_WOLF, target: 3, have: 0 }],
  },
  {
    id: 'well-fed',
    title: 'Well Fed',
    blurb: 'Eat three meals. A hungry survivor makes hungry mistakes.',
    reward: 25,
    goals: [{ kind: EVENT_MEAL, target: 3, have: 0 }],
  },
  {
    id: 'dawn-six',
    title: 'Dawn of Day Six',
    blurb: 'Outlast the fifth night and walk out of the vale at first light.',
    reward: 100,
    goals: [{ kind: EVENT_RESCUE, target: 1, have: 0 }],
  },
];

export class FieldJournal {
  constructor() {
    // A private copy of the pages: progress lives on the copy, so two
    // journals never share a counter.
    this.quests = JOURNAL_PAGES.map((page) => ({
      id: page.id,
      title: page.title,
      blurb: page.blurb,
      reward: page.reward,
      done: false,
      goals: page.goals.map((goal) => ({ kind: goal.kind, target: goal.target, have: 0 })),
    }));
    /** Structure kinds already raised, for the homestead count. */
    this.raisedKinds = [];
    /** Points this journal has paid out so far. */
    this.bonusPaid = 0;
    /** How many quests have closed. */
    this.closedCount = 0;
    /** Whether the journal panel is drawn on screen. */
    this.isOpen = false;
    /** The last quest to close, so the game can announce it. */
    this.lastClosed = null;
    /** Quests closed since the last takeClosed() call. */
    this.freshlyClosed = [];
  }

  /** Move one event kind forward by `amount`, close any quest whose
   *  goals are all met, and return the reward points just earned. */
  _advance(kind, amount) {
    let earned = 0;
    for (const quest of this.quests) {
      if (quest.done) continue;
      let changed = false;
      for (const goal of quest.goals) {
        if (goal.kind !== kind) continue;
        const before = goal.have;
        goal.have = Math.min(goal.target, goal.have + amount);
        if (goal.have !== before) changed = true;
      }
      if (!changed) continue;
      const finished = quest.goals.every((goal) => goal.have >= goal.target);
      if (finished) {
        quest.done = true;
        this.closedCount += 1;
        this.bonusPaid += quest.reward;
        this.lastClosed = quest;
        this.freshlyClosed.push(quest);
        earned += quest.reward;
      }
    }
    return earned;
  }

  /** Wood (or stone, berries, caps) came into the satchel. Only pine
   *  counts toward the first task; the rest is tracked nowhere here. */
  noteGather(kind, amount) {
    if (kind !== 'pine') return 0;
    return this._advance(EVENT_WOOD, amount);
  }

  /** A log was fed to a lit campfire. */
  noteFedFire() {
    return this._advance(EVENT_FIRE_FED, 1);
  }

  /** Something was raised. `key` is the recipe key: torch, fire,
   *  wall or lean. A campfire also counts toward its own quest, and
   *  each distinct kind counts once toward the homestead. */
  noteBuilt(key) {
    let earned = 0;
    if (key === 'fire') earned += this._advance(EVENT_FIRE_BUILT, 1);
    if (!this.raisedKinds.includes(key)) {
      this.raisedKinds.push(key);
      earned += this._advance(EVENT_BUILT, 1);
    }
    return earned;
  }

  /** A beast was driven off by the hatchet. Only wolves count toward
   *  the warden's task; boars are their own reward. */
  noteDrivenOff(kind) {
    if (kind !== 'wolf') return 0;
    return this._advance(EVENT_WOLF, 1);
  }

  /** Dawn broke after a night survived. `nights` is the running total,
   *  so a fresh journal can be told the count instead of counting up. */
  noteNightSurvived(nights) {
    const quest = this.quests.find((q) => q.id === 'first-night');
    if (!quest || quest.done) return 0;
    const goal = quest.goals[0];
    const step = Math.min(goal.target, nights) - goal.have;
    if (step <= 0) return 0;
    return this._advance(EVENT_NIGHT, step);
  }

  /** Ash ate something: a berry, a cap, or a haunch of meat. */
  noteAte() {
    return this._advance(EVENT_MEAL, 1);
  }

  /** The rescue dawn arrived — the last page closes. */
  noteWon() {
    return this._advance(EVENT_RESCUE, 1);
  }

  /** Quests still open, in page order, for the panel. */
  openQuests() {
    return this.quests.filter((quest) => !quest.done);
  }

  /** Quests already closed, in page order, for the panel. */
  closedQuests() {
    return this.quests.filter((quest) => quest.done);
  }

  /** Hand over the quests that closed since the last call, and clear
   *  the list, so the game announces each one exactly once. */
  takeClosed() {
    const fresh = this.freshlyClosed;
    this.freshlyClosed = [];
    return fresh;
  }

  /** One line of progress for a quest, e.g. "2 / 5" or "done". */
  progressLine(quest) {
    if (quest.done) return 'done';
    return quest.goals.map((goal) => `${goal.have} / ${goal.target}`).join(' · ');
  }

  /** A short count for the panel header, e.g. "3 of 8 done". */
  tallyLine() {
    return `${this.closedCount} of ${this.quests.length} done`;
  }

  /** Plain data for a save file: progress, closed flags, the kinds
   *  already raised, and the points paid out. Nothing here holds a
   *  reference to the live game, so it round-trips through JSON. */
  snapshot() {
    return {
      quests: this.quests.map((quest) => ({
        id: quest.id,
        done: quest.done,
        have: quest.goals.map((goal) => goal.have),
      })),
      raisedKinds: [...this.raisedKinds],
      bonusPaid: this.bonusPaid,
      closedCount: this.closedCount,
    };
  }

  /** Restore a snapshot made by snapshot(). Unknown ids and stale
   *  shapes are skipped rather than trusted, so an old save can
   *  never corrupt a fresh journal. */
  restore(data) {
    if (!data || !Array.isArray(data.quests)) return false;
    for (const saved of data.quests) {
      const quest = this.quests.find((q) => q.id === saved.id);
      if (!quest || !Array.isArray(saved.have)) continue;
      quest.goals.forEach((goal, index) => {
        const value = saved.have[index];
        if (Number.isInteger(value) && value >= 0) {
          goal.have = Math.min(goal.target, value);
        }
      });
      quest.done = !!saved.done && quest.goals.every((goal) => goal.have >= goal.target);
    }
    this.raisedKinds = Array.isArray(data.raisedKinds)
      ? data.raisedKinds.filter((kind) => typeof kind === 'string')
      : [];
    this.closedCount = this.quests.filter((quest) => quest.done).length;
    this.bonusPaid = this.quests
      .filter((quest) => quest.done)
      .reduce((sum, quest) => sum + quest.reward, 0);
    this.lastClosed = null;
    this.freshlyClosed = [];
    return true;
  }
}
