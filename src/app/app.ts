import { Component, inject, signal } from '@angular/core';
import { EquipmentIconComponent } from './equipment-icon';
import {
  Arcana,
  ArcanaCategoryDefinition,
  BuildConfiguration,
  CalculationProfile,
  calculateItemProgression,
  calculateStat,
  EquipmentItem,
  GameLocale,
  GameCatalog,
  GameDataStore,
  Hero,
  HeroStats,
  HeroStat,
  ItemEffect,
  LocalizedEntity,
  StatCalculationRule,
  DEFAULT_LOCALES,
  normalizeBuild,
  validateCatalog,
  validateLocale,
} from './game-data';
import { IntroSettingsStore, validateIntroSettings } from './intro-settings';

type Language = string;
type EditorTranslationField = 'name' | 'description' | 'bonuses' | 'passives' | 'note';

interface ItemEditorDraft {
  id: string;
  category: string;
  tier: string;
  cost: number;
  icon: string;
  effects: Partial<Record<HeroStat, ItemEffect>>;
  recipe: string[];
  source: string;
  note: string;
  status: string;
}

interface HeroEditorDraft {
  id: string;
  icon: string;
  baseStats: HeroStats;
}

interface ArcanaEditorDraft {
  id: string;
  category: string;
  icon: string;
  effects: Partial<Record<HeroStat, ItemEffect>>;
  source: string;
  note: string;
  status: string;
}

type CalculationRuleField = 'percentBasis' | 'percentAggregation' | 'rounding' | 'minimum' | 'maximum';

const DEFAULT_PROFILE_RULE: StatCalculationRule = {
  percentBasis: 'base-plus-flat',
  percentAggregation: 'additive',
  rounding: 'none',
};

const MAX_ITEM_ICON_BYTES = 512 * 1024;

function storedLanguage(locales: GameLocale[]): Language {
  try {
    const stored = typeof localStorage !== 'undefined' ? localStorage.getItem('honor-of-kings.language') : null;
    return locales.find((locale) => locale.locale === stored)?.locale ?? locales.find((locale) => locale.locale === 'es')?.locale ?? locales[0].locale;
  } catch {
    return locales[0].locale;
  }
}

@Component({
  imports: [EquipmentIconComponent],
  selector: 'app-builder',
  styleUrl: './app.scss',
  templateUrl: './app.page.html',
})
export class App {
  private readonly store = inject(GameDataStore);
  private readonly introSettingsStore = inject(IntroSettingsStore);
  protected readonly catalog = signal(this.store.loadCatalog());
  protected readonly build = signal(this.store.loadBuild(this.catalog()));
  protected readonly locales = signal(this.store.loadLocales());
  protected readonly selectedItemId = signal('');
  protected readonly language = signal<Language>(storedLanguage(this.locales()));
  protected readonly categoryFilter = signal(this.catalog().rules.categories[0]?.id ?? '');
  protected readonly arcanaCategoryFilter = signal(this.catalog().rules.arcanaCategories[0]?.id ?? '');
  protected readonly equipmentLevel = signal(
    this.catalog().rules.tiers.find((tier) => tier.id === 'advanced')?.id ?? this.catalog().rules.tiers[0]?.id ?? '',
  );
  protected readonly editingBaseStats = signal(false);
  protected readonly heroEditorOpen = signal(false);
  protected readonly heroDraft = signal<HeroEditorDraft | null>(null);
  protected readonly heroTranslations = signal<Record<string, LocalizedEntity>>({});
  protected readonly itemDetailsOpen = signal(false);
  protected readonly languageManagerOpen = signal(false);
  protected readonly currentView = signal<'builder' | 'items' | 'arcanas' | 'calculations'>('builder');
  protected readonly editorDraft = signal<ItemEditorDraft | null>(null);
  protected readonly editorTranslations = signal<Record<string, LocalizedEntity>>({});
  protected readonly editingItemId = signal<string | null>(null);
  protected readonly recipeSearch = signal('');
  protected readonly iconLoading = signal(false);
  protected readonly tierDraftTranslations = signal<Record<string, string>>({});
  protected readonly tierDraftAllowsRecipe = signal(true);
  protected readonly tierDraftRecipeComponent = signal(true);
  protected readonly statusMessage = signal('');
  protected readonly errorMessage = signal('');
  protected readonly arcanaDraft = signal<ArcanaEditorDraft | null>(null);
  protected readonly arcanaTranslations = signal<Record<string, LocalizedEntity>>({});
  protected readonly editingArcanaId = signal<string | null>(null);
  protected readonly calculationProfileDraft = signal<CalculationProfile | null>(null);
  protected readonly editingCalculationProfileId = signal<string | null>(null);
  protected get statDefinitions() {
    return this.catalog().rules.stats;
  }

  protected get categories() {
    return [...this.catalog().rules.categories].sort((first, second) => first.order - second.order);
  }

  protected get equipmentTiers() {
    return [...this.catalog().rules.tiers].sort((first, second) => first.order - second.order);
  }

  protected get calculationProfiles(): CalculationProfile[] {
    return this.catalog().calculationProfiles;
  }

  protected get currentCalculationProfile(): CalculationProfile {
    return this.calculationProfiles.find((profile) => profile.id === this.catalog().activeCalculationProfileId) ?? this.calculationProfiles[0];
  }

  protected calculationProfileName(profile: CalculationProfile): string {
    return this.t(profile.label);
  }

  protected calculationRule(stat: HeroStat): StatCalculationRule {
    return { ...DEFAULT_PROFILE_RULE, ...this.calculationProfileDraft()?.stats[stat] };
  }

  protected calculationFormulaPreview(stat: HeroStat): string {
    const rule = this.calculationRule(stat);
    const base = this.t('Base stat');
    const flat = this.t('Flat bonuses');
    const percentFactor = rule.percentAggregation === 'multiplicative'
      ? this.t('Product of percent factors')
      : this.t('One plus the sum of percentages');
    const formula = rule.percentBasis === 'base'
      ? `(${base} × ${percentFactor}) + ${flat}`
      : `(${base} + ${flat}) × ${percentFactor}`;
    const rounding = this.t(({ none: 'No rounding', nearest: 'Round to nearest integer', floor: 'Round down', ceil: 'Round up' } as const)[rule.rounding]);
    const limits = [
      rule.minimum === undefined ? '' : `${this.t('Minimum')}: ${this.formatNumber(rule.minimum)}`,
      rule.maximum === undefined ? '' : `${this.t('Maximum')}: ${this.formatNumber(rule.maximum)}`,
    ].filter(Boolean);
    return [formula, rounding, ...limits].join(' · ');
  }

  protected get arcanaCategories(): ArcanaCategoryDefinition[] {
    return [...this.catalog().rules.arcanaCategories].sort((first, second) => first.order - second.order);
  }

  protected get arcanasInCategory(): Arcana[] {
    return this.catalog().arcanas.filter((arcana) => arcana.category === this.arcanaCategoryFilter());
  }

  protected get editorArcanas(): Arcana[] {
    return [...this.catalog().arcanas].sort((first, second) => this.arcanaName(first).localeCompare(this.arcanaName(second), this.language()));
  }

  protected get selectedArcanas(): Arcana[] {
    const arcanasById = new Map(this.catalog().arcanas.map((arcana) => [arcana.id, arcana]));
    return this.build().arcanaIds.map((id) => arcanasById.get(id)).filter((arcana): arcana is Arcana => arcana !== undefined);
  }

  protected get selectedArcanasInCategory(): Arcana[] {
    return this.selectedArcanas.filter((arcana) => arcana.category === this.arcanaCategoryFilter());
  }

  protected get arcanaStatSummaries() {
    return this.statDefinitions.map((stat) => {
      const base = this.activeHero.baseStats[stat.key];
      const total = calculateStat(this.activeHero, [], stat.key, this.selectedArcanas, this.currentCalculationProfile);
      return { ...stat, base, total, delta: total - base };
    }).filter((stat) => stat.delta !== 0);
  }

  protected get isNewEditorArcana(): boolean {
    return this.editingArcanaId() === null;
  }

  protected arcanaCategorySlots(categoryId: string): number {
    return this.arcanaCategories.find((category) => category.id === categoryId)?.slots ?? 0;
  }

  protected arcanaCategoryColor(categoryId: string): string {
    return this.arcanaCategories.find((category) => category.id === categoryId)?.color ?? '#4e8bd6';
  }

  protected arcanaCategoryCount(categoryId: string): number {
    return this.selectedArcanas.filter((arcana) => arcana.category === categoryId).length;
  }

  protected arcanaSelectedCount(arcanaId: string): number {
    return this.build().arcanaIds.filter((id) => id === arcanaId).length;
  }

  protected arcanaEffectSummaries(arcana: Arcana) {
    return Object.entries(arcana.effects).flatMap(([key, effect]) => {
      const stat = this.statDefinitions.find((definition) => definition.key === key);
      if (!stat || !effect) return [];
      return [{
        key: stat.key,
        label: stat.shortLabel,
        value: [
          effect.flat ? `+${this.formatNumber(effect.flat)}${stat.unit}` : '',
          effect.percent ? `+${this.formatNumber(effect.percent * 100)}%` : '',
        ].filter(Boolean).join(' '),
      }];
    });
  }

  protected arcanaName(arcana: Arcana): string {
    return this.activeLocale.entities.arcanas[arcana.id]?.name ?? this.fallbackLocale.entities.arcanas[arcana.id]?.name ?? arcana.id;
  }

  protected arcanaTranslationValue(localeId: string, field: 'name' | 'description'): string {
    return this.arcanaTranslations()[localeId]?.[field] ?? '';
  }

  protected updateArcanaTranslation(localeId: string, field: 'name' | 'description', event: Event): void {
    const value = (event.target as HTMLInputElement | HTMLTextAreaElement).value;
    const current = this.arcanaTranslations()[localeId] ?? { name: '' };
    this.arcanaTranslations.update((translations) => ({
      ...translations,
      [localeId]: { ...current, [field]: value },
    }));
  }

  protected updateArcanaEffect(stat: HeroStat, type: 'flat' | 'percent', event: Event): void {
    const draft = this.arcanaDraft();
    if (!draft) return;
    const inputValue = (event.target as HTMLInputElement).value;
    const enteredValue = inputValue === '' ? undefined : Number(inputValue);
    if (enteredValue !== undefined && !Number.isFinite(enteredValue)) return;
    const value = enteredValue === undefined || enteredValue === 0
      ? undefined
      : type === 'percent' ? enteredValue / 100 : enteredValue;
    const effect = { ...(draft.effects[stat] ?? {}) };
    if (value === undefined) delete effect[type];
    else effect[type] = value;
    const effects = { ...draft.effects };
    if (effect.flat === undefined && effect.percent === undefined) delete effects[stat];
    else effects[stat] = effect;
    this.arcanaDraft.set({ ...draft, effects });
  }

  protected arcanaEditorPercentValue(stat: HeroStat): number | '' {
    const percent = this.arcanaDraft()?.effects[stat]?.percent;
    return percent === undefined ? '' : percent * 100;
  }

  protected tierAllowsRecipe(tierId: string): boolean {
    return this.catalog().rules.tiers.find((tier) => tier.id === tierId)?.allowsRecipe ?? false;
  }

  protected tierCanBeRecipeComponent(tierId: string): boolean {
    return this.catalog().rules.tiers.find((tier) => tier.id === tierId)?.recipeComponent ?? false;
  }

  protected get editorItems(): EquipmentItem[] {
    return [...this.catalog().items].sort((first, second) => this.itemName(first).localeCompare(this.itemName(second), this.language()));
  }

  protected get recipeCandidates(): EquipmentItem[] {
    const draft = this.editorDraft();
    const query = this.recipeSearch().trim().toLocaleLowerCase(this.language());
    return this.editorItems.filter((item) => this.tierCanBeRecipeComponent(item.tier) && item.id !== draft?.id &&
      (!query || this.itemName(item).toLocaleLowerCase(this.language()).includes(query) || item.id.includes(query)));
  }

  protected get isNewEditorItem(): boolean {
    return this.editingItemId() === null;
  }

  protected editorPercentValue(stat: HeroStat): number | '' {
    const percent = this.editorDraft()?.effects[stat]?.percent;
    return percent === undefined ? '' : percent * 100;
  }

  constructor() {
    document.documentElement.lang = this.language();
    document.documentElement.dir = this.activeLocale.direction;
    this.statusMessage.set(this.t('Saved on this device'));
  }

  protected get activeLocale(): GameLocale {
    return this.locales().find((locale) => locale.locale === this.language()) ?? this.locales()[0];
  }

  private get fallbackLocale(): GameLocale {
    return this.locales().find((locale) => locale.locale === 'en') ?? this.locales()[0];
  }

  protected get activeHero(): Hero {
    return this.catalog().heroes.find((hero) => hero.id === this.build().heroId) ?? this.catalog().heroes[0];
  }

  protected get equippedItems(): EquipmentItem[] {
    const itemsById = new Map(this.catalog().items.map((item) => [item.id, item]));
    return this.build().itemIds.map((id) => itemsById.get(id)).filter((item): item is EquipmentItem => item !== undefined);
  }

  protected get itemProgression() {
    return calculateItemProgression(this.activeHero, this.equippedItems, this.statDefinitions, this.selectedArcanas, this.currentCalculationProfile);
  }

  protected get loadoutSlots(): (EquipmentItem | null)[] {
    return Array.from({ length: this.catalog().rules.buildSlots }, (_, index) => this.equippedItems[index] ?? null);
  }

  protected get filteredItems(): EquipmentItem[] {
    const filter = this.categoryFilter();
    const tier = this.equipmentLevel();
    return this.catalog().items.filter((item) => item.tier === tier && item.category === filter);
  }

  protected get selectedItem(): EquipmentItem | undefined {
    return this.catalog().items.find((item) => item.id === this.selectedItemId());
  }

  protected get statSummaries() {
    return this.statDefinitions.map((stat) => ({
      ...stat,
      base: calculateStat(this.activeHero, [], stat.key, this.selectedArcanas, this.currentCalculationProfile),
      total: calculateStat(this.activeHero, this.equippedItems, stat.key, this.selectedArcanas, this.currentCalculationProfile),
    }));
  }

  protected itemEffectSummaries(item: EquipmentItem) {
    const itemIndex = this.build().itemIds.indexOf(item.id);
    const beforeItems = itemIndex >= 0 ? this.equippedItems.slice(0, itemIndex) : this.equippedItems;

    return Object.entries(item.effects).flatMap(([key, effect]) => {
      const stat = this.statDefinitions.find((definition) => definition.key === key);
      if (!stat || !effect) return [];

      const before = calculateStat(this.activeHero, beforeItems, stat.key, this.selectedArcanas, this.currentCalculationProfile);
      const after = calculateStat(this.activeHero, [...beforeItems, item], stat.key, this.selectedArcanas, this.currentCalculationProfile);
      const flatBefore = [...beforeItems, ...this.selectedArcanas]
        .reduce((sum, equipped) => sum + (equipped.effects[stat.key]?.flat ?? 0), 0);
      const modifiers = [
        effect.flat ? `+${this.formatNumber(effect.flat)}${stat.unit}` : '',
        effect.percent ? `+${this.formatNumber(effect.percent * 100)}%` : '',
      ].filter(Boolean);

      return [{
        key: stat.key,
        label: stat.label,
        modifier: modifiers.join(' '),
        amount: after - before,
        before,
        after,
        unit: stat.unit,
        formula: effect.percent ? this.calculationFormula(stat.key, effect.percent, flatBefore, after - before) : '',
        isPercent: Boolean(effect.percent),
      }];
    });
  }

  protected get totalCost(): number {
    return this.equippedItems.reduce((sum, item) => sum + item.cost, 0);
  }

  protected formatNumber(value: number): string {
    return new Intl.NumberFormat(this.language(), { maximumFractionDigits: 2 }).format(value);
  }

  protected calculationFormula(stat: HeroStat, percent: number, flatBefore: number, amount: number): string {
    const strategy = this.currentCalculationProfile.stats[stat];
    const basis = strategy?.percentBasis === 'base' ? this.activeHero.baseStats[stat] : this.activeHero.baseStats[stat] + flatBefore;
    const simpleFormula = (!strategy || strategy.percentAggregation === 'additive') &&
      (!strategy || strategy.rounding === 'none') && strategy?.minimum === undefined && strategy?.maximum === undefined;
    if (simpleFormula) {
      const statDefinition = this.statDefinitions.find((definition) => definition.key === stat);
      const sign = amount >= 0 ? '+' : '';
      return `(${this.formatNumber(basis)}) × ${this.formatNumber(percent * 100)}% = ${sign}${this.formatNumber(amount)}${statDefinition?.unit ?? ''}`;
    }
    const statDefinition = this.statDefinitions.find((definition) => definition.key === stat);
    const sign = amount >= 0 ? '+' : '';
    return `${this.t('Selected profile')}: ${this.calculationProfileName(this.currentCalculationProfile)} · ${this.t(strategy?.percentBasis === 'base' ? 'Percent of hero base' : 'Percent of base plus flat bonuses')} · ${this.t(strategy?.percentAggregation === 'multiplicative' ? 'Multiplicative percent stacking' : 'Additive percent stacking')} · ${this.t('Actual contribution')}: ${sign}${this.formatNumber(amount)}${statDefinition?.unit ?? ''}`;
  }

  protected t(key: string): string {
    return this.activeLocale.messages[key] ?? this.fallbackLocale.messages[key] ?? key;
  }

  protected setLanguage(language: Language): void {
    if (!this.locales().some((locale) => locale.locale === language)) return;
    this.language.set(language);
    document.documentElement.lang = language;
    document.documentElement.dir = this.activeLocale.direction;
    this.statusMessage.set(this.t('Saved on this device'));
    try {
      localStorage.setItem('honor-of-kings.language', language);
    } catch {
      // Language selection still works when browser storage is unavailable.
    }
  }

  protected openLanguageManager(): void {
    this.languageManagerOpen.set(true);
  }

  protected showBuilder(): void {
    this.currentView.set('builder');
    this.errorMessage.set('');
  }

  protected showItemEditor(): void {
    this.currentView.set('items');
    this.errorMessage.set('');
    if (!this.editorDraft()) this.startNewItem();
  }

  protected showArcanaEditor(): void {
    this.currentView.set('arcanas');
    this.errorMessage.set('');
    if (!this.arcanaDraft()) this.startNewArcana();
  }

  protected showCalculationProfiles(): void {
    this.currentView.set('calculations');
    this.errorMessage.set('');
    const profile = this.currentCalculationProfile;
    if (profile) this.editCalculationProfile(profile);
  }

  protected editCalculationProfile(profile: CalculationProfile): void {
    this.editingCalculationProfileId.set(profile.id);
    this.calculationProfileDraft.set(structuredClone(profile));
    this.errorMessage.set('');
  }

  protected startNewCalculationProfile(): void {
    const current = this.currentCalculationProfile;
    this.editingCalculationProfileId.set(null);
    this.calculationProfileDraft.set({
      id: '',
      label: '',
      stats: structuredClone(current?.stats ?? {}),
    });
    this.errorMessage.set('');
  }

  protected updateCalculationProfileField(field: 'id' | 'label', event: Event): void {
    const draft = this.calculationProfileDraft();
    if (!draft) return;
    const value = (event.target as HTMLInputElement).value;
    this.calculationProfileDraft.set({ ...draft, [field]: value });
  }

  protected updateCalculationRule(stat: HeroStat, field: CalculationRuleField, event: Event): void {
    const draft = this.calculationProfileDraft();
    if (!draft) return;
    const input = event.target as HTMLInputElement | HTMLSelectElement;
    const current = { ...DEFAULT_PROFILE_RULE, ...draft.stats[stat] };
    const updatedRule = { ...current };
    if (field === 'minimum' || field === 'maximum') {
      const value = input.value === '' ? undefined : Number(input.value);
      if (value !== undefined && !Number.isFinite(value)) return;
      if (value === undefined) delete updatedRule[field];
      else updatedRule[field] = value;
    } else if (field === 'percentBasis') {
      updatedRule.percentBasis = input.value as StatCalculationRule['percentBasis'];
    } else if (field === 'percentAggregation') {
      updatedRule.percentAggregation = input.value as StatCalculationRule['percentAggregation'];
    } else {
      updatedRule.rounding = input.value as StatCalculationRule['rounding'];
    }
    this.calculationProfileDraft.set({ ...draft, stats: { ...draft.stats, [stat]: updatedRule } });
  }

  protected saveCalculationProfile(): void {
    const draft = this.calculationProfileDraft();
    if (!draft) return;
    const label = draft.label.trim();
    const id = (draft.id.trim() || this.slug(label)).toLowerCase();
    if (!label || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
      this.errorMessage.set(this.t('Enter a profile name and a stable ID using lowercase letters, numbers and hyphens.'));
      return;
    }
    if (this.calculationProfiles.some((profile) => profile.id === id && profile.id !== this.editingCalculationProfileId())) {
      this.errorMessage.set(this.t('A calculation profile already uses this ID.'));
      return;
    }
    try {
      const profile = { ...draft, id, label };
      const profiles = this.editingCalculationProfileId()
        ? this.calculationProfiles.map((candidate) => candidate.id === this.editingCalculationProfileId() ? profile : candidate)
        : [...this.calculationProfiles, profile];
      const catalog = validateCatalog({
        ...this.catalog(),
        calculationProfiles: profiles,
        activeCalculationProfileId: this.editingCalculationProfileId()
          ? this.catalog().activeCalculationProfileId
          : id,
      });
      this.saveCatalog(catalog);
      this.editingCalculationProfileId.set(id);
      this.calculationProfileDraft.set(profile);
      this.errorMessage.set('');
      this.statusMessage.set(this.t('Calculation profile saved'));
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : this.t('Could not save this calculation profile.'));
    }
  }

  protected deleteCalculationProfile(): void {
    const id = this.editingCalculationProfileId();
    if (!id || this.calculationProfiles.length <= 1 ||
      (typeof globalThis.confirm === 'function' && !globalThis.confirm(this.t('Delete this calculation profile?')))) return;
    const profiles = this.calculationProfiles.filter((profile) => profile.id !== id);
    const activeCalculationProfileId = this.catalog().activeCalculationProfileId === id
      ? profiles[0].id
      : this.catalog().activeCalculationProfileId;
    this.saveCatalog(validateCatalog({ ...this.catalog(), calculationProfiles: profiles, activeCalculationProfileId }));
    this.editCalculationProfile(profiles.find((profile) => profile.id === activeCalculationProfileId) ?? profiles[0]);
    this.statusMessage.set(this.t('Calculation profile deleted'));
  }

  protected exportCalculationProfiles(): void {
    this.downloadJson({
      activeProfileId: this.catalog().activeCalculationProfileId,
      profiles: this.calculationProfiles,
    }, 'calculation-profiles.json');
    this.statusMessage.set(this.t('Calculation profiles exported successfully'));
  }

  protected editSelectedItem(): void {
    const item = this.selectedItem;
    if (!item) return;
    this.currentView.set('items');
    this.editCatalogItem(item);
  }

  protected tierTranslationValue(localeId: string): string {
    return this.tierDraftTranslations()[localeId] ?? '';
  }

  protected updateTierTranslation(localeId: string, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.tierDraftTranslations.update((translations) => ({ ...translations, [localeId]: value }));
  }

  protected updateTierOption(option: 'allowsRecipe' | 'recipeComponent', event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (option === 'allowsRecipe') this.tierDraftAllowsRecipe.set(checked);
    else this.tierDraftRecipeComponent.set(checked);
  }

  protected addEquipmentTier(): void {
    const translations = this.tierDraftTranslations();
    const idName = translations['en']?.trim() || translations[this.language()]?.trim() || '';
    const id = `custom-${this.slug(idName)}`;
    if (!idName || Object.values(translations).some((name) => !name.trim())) {
      this.errorMessage.set(this.t('Add a name for every language.'));
      return;
    }
    if (!this.slug(idName) || this.equipmentTiers.some((tier) => tier.id === id)) {
      this.errorMessage.set(this.t('A section already uses this ID or its name is invalid.'));
      return;
    }

    const label = `equipment-tier:${id}`;
    const catalog = validateCatalog({
      ...this.catalog(),
      rules: {
        ...this.catalog().rules,
        tiers: [...this.catalog().rules.tiers, {
          id,
          label,
          order: Math.max(...this.equipmentTiers.map((tier) => tier.order), 0) + 1,
          allowsRecipe: this.tierDraftAllowsRecipe(),
          recipeComponent: this.tierDraftRecipeComponent(),
        }],
      },
    });
    const locales = this.locales().map((locale) => validateLocale({
      ...locale,
      messages: { ...locale.messages, [label]: translations[locale.locale].trim() },
    }));
    this.saveCatalog(catalog);
    this.locales.set(locales);
    this.store.saveLocales(locales);
    this.equipmentLevel.set(id);
    this.tierDraftTranslations.set({});
    this.errorMessage.set('');
    this.statusMessage.set(this.t('Section added'));
  }

  protected removeEquipmentTier(tierId: string): void {
    const tier = this.equipmentTiers.find((candidate) => candidate.id === tierId);
    if (!tier?.id.startsWith('custom-')) return;
    if (this.catalog().items.some((item) => item.tier === tierId)) {
      this.errorMessage.set(this.t('Move all items out of this section before deleting it.'));
      return;
    }

    const catalog = validateCatalog({
      ...this.catalog(),
      rules: { ...this.catalog().rules, tiers: this.catalog().rules.tiers.filter((entry) => entry.id !== tierId) },
    });
    const locales = this.locales().map((locale) => {
      const messages = { ...locale.messages };
      delete messages[tier.label];
      return { ...locale, messages };
    });
    this.saveCatalog(catalog);
    this.locales.set(locales);
    this.store.saveLocales(locales);
    if (this.equipmentLevel() === tierId) {
      this.equipmentLevel.set(this.equipmentTiers.find((entry) => entry.id === 'advanced')?.id ?? this.equipmentTiers[0]?.id ?? '');
    }
    this.errorMessage.set('');
    this.statusMessage.set(this.t('Section deleted'));
  }

  protected startNewItem(): void {
    this.editingItemId.set(null);
    this.recipeSearch.set('');
    this.editorDraft.set({
      id: '',
      category: this.categoryFilter() || this.categories[0]?.id || '',
      tier: this.equipmentLevel() || this.equipmentTiers[0]?.id || '',
      cost: 0,
      icon: '',
      effects: {},
      recipe: [],
      source: '',
      note: '',
      status: 'user-edited',
    });
    this.editorTranslations.set(Object.fromEntries(this.locales().map((locale) => [locale.locale, { name: '' }])));
    this.errorMessage.set('');
  }

  protected editCatalogItem(item: EquipmentItem): void {
    this.editingItemId.set(item.id);
    this.recipeSearch.set('');
    this.editorDraft.set({
      id: item.id,
      category: item.category,
      tier: item.tier,
      cost: item.cost,
      icon: item.icon,
      effects: structuredClone(item.effects),
      recipe: [...item.recipe],
      source: item.provenance?.source ?? '',
      note: item.provenance?.note ?? '',
      status: item.provenance?.status ?? 'user-edited',
    });
    this.editorTranslations.set(Object.fromEntries(this.locales().map((locale) => [
      locale.locale,
      structuredClone(locale.entities.items[item.id] ?? { name: '' }),
    ])));
    this.errorMessage.set('');
  }

  protected editorTranslationValue(localeId: string, field: EditorTranslationField): string {
    const translation = this.editorTranslations()[localeId];
    return field === 'passives' ? (translation?.passives ?? []).join('\n') : translation?.[field] ?? '';
  }

  protected updateEditorTranslation(localeId: string, field: EditorTranslationField, event: Event): void {
    const value = (event.target as HTMLInputElement | HTMLTextAreaElement).value;
    const current = this.editorTranslations()[localeId] ?? { name: '' };
    const updated: LocalizedEntity = field === 'passives'
      ? { ...current, passives: value.split('\n').map((passive) => passive.trim()).filter(Boolean) }
      : { ...current, [field]: value };
    this.editorTranslations.update((translations) => ({ ...translations, [localeId]: updated }));
  }

  protected updateEditorField(field: 'id' | 'category' | 'tier' | 'cost' | 'source' | 'note' | 'status', event: Event): void {
    const draft = this.editorDraft();
    if (!draft) return;
    const input = event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
    const value = field === 'cost' ? Number(input.value) : input.value;
    this.editorDraft.set({ ...draft, [field]: value });
  }

  protected updateEditorEffect(stat: HeroStat, type: 'flat' | 'percent', event: Event): void {
    const draft = this.editorDraft();
    if (!draft) return;
    const inputValue = (event.target as HTMLInputElement).value;
    const enteredValue = inputValue === '' ? undefined : Number(inputValue);
    if (enteredValue !== undefined && !Number.isFinite(enteredValue)) return;
    const value = enteredValue === undefined || enteredValue === 0
      ? undefined
      : type === 'percent' ? enteredValue / 100 : enteredValue;
    const effect = { ...(draft.effects[stat] ?? {}) };
    if (value === undefined) delete effect[type];
    else effect[type] = value;
    const effects = { ...draft.effects };
    if (effect.flat === undefined && effect.percent === undefined) delete effects[stat];
    else effects[stat] = effect;
    this.editorDraft.set({ ...draft, effects });
  }

  protected toggleEditorRecipe(itemId: string, event: Event): void {
    const draft = this.editorDraft();
    if (!draft) return;
    const checked = (event.target as HTMLInputElement).checked;
    const recipe = checked
      ? [...new Set([...draft.recipe, itemId])]
      : draft.recipe.filter((id) => id !== itemId);
    this.editorDraft.set({ ...draft, recipe });
  }

  protected updateRecipeSearch(event: Event): void {
    this.recipeSearch.set((event.target as HTMLInputElement).value);
  }

  protected async chooseItemIcon(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.iconLoading.set(true);
    try {
      if (!['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(file.type)) {
        throw new Error(this.t('Choose a PNG, JPEG, WebP or SVG image.'));
      }
      if (file.size > MAX_ITEM_ICON_BYTES) {
        throw new Error(this.t('The image must be smaller than 512 KB.'));
      }
      const icon = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error(this.t('Could not read the image file.')));
        reader.onerror = () => reject(new Error(this.t('Could not read the image file.')));
        reader.readAsDataURL(file);
      });
      this.editorDraft.update((draft) => draft ? { ...draft, icon } : draft);
      this.errorMessage.set('');
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : this.t('Could not read the image file.'));
    } finally {
      this.iconLoading.set(false);
      input.value = '';
    }
  }

  protected clearEditorIcon(): void {
    this.editorDraft.update((draft) => draft ? { ...draft, icon: '' } : draft);
  }

  protected closeItemForm(): void {
    this.editorDraft.set(null);
    this.editingItemId.set(null);
  }

  protected saveEditorItem(): void {
    const draft = this.editorDraft();
    if (!draft) return;
    const nameForId = this.editorTranslations()[this.language()]?.name ?? '';
    const id = (this.editingItemId() ?? (draft.id.trim() || this.slug(nameForId))).trim();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
      this.errorMessage.set(this.t('Use a stable ID with lowercase letters, numbers and hyphens.'));
      return;
    }
    if (!this.categories.some((category) => category.id === draft.category) ||
      !this.equipmentTiers.some((tier) => tier.id === draft.tier) || !Number.isFinite(draft.cost) || draft.cost < 0) {
      this.errorMessage.set(this.t('Check the category, tier and non-negative price.'));
      return;
    }
    const duplicate = this.catalog().items.some((item) => item.id === id && item.id !== this.editingItemId());
    if (duplicate) {
      this.errorMessage.set(this.t('An item already uses this ID.'));
      return;
    }

    const translations = this.editorTranslations();
    for (const locale of this.locales()) {
      if (!translations[locale.locale]?.name?.trim()) {
        this.errorMessage.set(`${this.t('Add a name for every language.')}: ${locale.languageName}`);
        return;
      }
    }

    try {
      const item: EquipmentItem = {
        id,
        category: draft.category,
        tier: draft.tier,
        cost: draft.cost,
        icon: draft.icon,
        effects: draft.effects,
        recipe: this.tierAllowsRecipe(draft.tier) ? draft.recipe : [],
        provenance: {
          source: draft.source.trim(),
          note: draft.note.trim(),
          status: draft.status.trim() || 'user-edited',
        },
      };
      const items = this.editingItemId()
        ? this.catalog().items.map((existing) => existing.id === this.editingItemId() ? item : existing)
        : [...this.catalog().items, item];
      const catalog = validateCatalog({ ...this.catalog(), items });
      const locales = this.locales().map((locale) => {
        const translated = translations[locale.locale];
        const updatedTranslation = {
          ...locale.entities.items[id],
          ...translated,
          name: translated.name.trim(),
        };
        const updatedLocale: GameLocale = {
          ...locale,
          entities: {
            ...locale.entities,
            items: { ...locale.entities.items, [id]: updatedTranslation },
          },
        };
        return validateLocale(updatedLocale);
      });
      this.saveCatalog(catalog);
      this.updateBuild(normalizeBuild(this.build(), catalog));
      this.locales.set(locales);
      this.store.saveLocales(locales);
      this.editingItemId.set(id);
      this.editorDraft.set({ ...draft, id });
      this.categoryFilter.set(item.category);
      this.equipmentLevel.set(item.tier);
      this.selectedItemId.set(id);
      this.errorMessage.set('');
      this.statusMessage.set(this.t('Item saved locally'));
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : this.t('Could not save this item.'));
    }
  }

  protected deleteEditorItem(): void {
    const id = this.editingItemId();
    if (!id) return;
    const catalog = validateCatalog({
      ...this.catalog(),
      items: this.catalog().items
        .filter((item) => item.id !== id)
        .map((item) => ({ ...item, recipe: item.recipe.filter((componentId) => componentId !== id) })),
    });
    const locales = this.locales().map((locale) => {
      const items = { ...locale.entities.items };
      delete items[id];
      return { ...locale, entities: { ...locale.entities, items } };
    });
    this.saveCatalog(catalog);
    this.locales.set(locales);
    this.store.saveLocales(locales);
    this.updateBuild({ ...this.build(), itemIds: this.build().itemIds.filter((itemId) => itemId !== id) });
    this.selectedItemId.set('');
    this.startNewItem();
    this.statusMessage.set(this.t('Item deleted'));
  }

  protected confirmDeleteItem(): boolean {
    return typeof globalThis.confirm === 'function' && globalThis.confirm(this.t('Delete this item and remove it from recipes and builds?'));
  }

  private slug(value: string): string {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  protected closeLanguageManager(): void {
    this.languageManagerOpen.set(false);
  }

  protected exportLanguageTemplate(): void {
    const template: GameLocale = {
      ...this.activeLocale,
      locale: 'xx',
      languageName: 'New language',
    };
    this.downloadJson(template, 'language-template.json');
  }

  protected async importLanguage(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const locale = validateLocale(JSON.parse(await file.text()) as unknown);
      const locales = [...this.locales()];
      const existing = locales.findIndex((entry) => entry.locale.toLowerCase() === locale.locale.toLowerCase());
      if (existing >= 0) locales[existing] = locale;
      else locales.push(locale);
      this.locales.set(locales);
      this.store.saveLocales(locales);
      this.setLanguage(locale.locale);
      this.languageManagerOpen.set(false);
      this.errorMessage.set('');
      this.statusMessage.set(`${locale.languageName} · ${this.t('Language imported successfully')}`);
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : this.t('Could not read the JSON file.'));
    } finally {
      input.value = '';
    }
  }

  protected itemName(item: EquipmentItem): string {
    return this.localizedItem(item)?.name ?? item.id;
  }

  protected heroName(hero: Hero): string {
    return this.activeLocale.entities.heroes[hero.id]?.name ?? this.fallbackLocale.entities.heroes[hero.id]?.name ?? hero.id;
  }

  protected heroIcon(hero: Hero): string {
    return hero.icon || 'assets/hero-portrait.svg';
  }

  protected heroRole(hero: Hero): string {
    return this.activeLocale.entities.heroes[hero.id]?.role ?? this.fallbackLocale.entities.heroes[hero.id]?.role ?? '';
  }

  protected categoryName(categoryId: string): string {
    const category = this.catalog().rules.categories.find((entry) => entry.id === categoryId);
    return this.t(category?.label ?? categoryId);
  }

  protected localizedPassives(item: EquipmentItem): string[] {
    return this.localizedItem(item)?.passives ?? this.fallbackLocale.entities.items[item.id]?.passives ?? [];
  }

  protected itemDescription(item: EquipmentItem): string | undefined {
    return this.localizedItem(item)?.description ?? this.fallbackLocale.entities.items[item.id]?.description;
  }

  protected itemWikiBonuses(item: EquipmentItem): string | undefined {
    return this.localizedItem(item)?.bonuses ?? this.fallbackLocale.entities.items[item.id]?.bonuses;
  }

  protected itemNote(item: EquipmentItem): string | undefined {
    return this.localizedItem(item)?.note ?? this.fallbackLocale.entities.items[item.id]?.note ?? item.provenance?.note;
  }

  private localizedItem(item: EquipmentItem) {
    return this.activeLocale.entities.items[item.id] ?? this.fallbackLocale.entities.items[item.id];
  }

  protected openItemDetails(): void {
    this.itemDetailsOpen.set(true);
  }

  protected closeItemDetails(): void {
    this.itemDetailsOpen.set(false);
  }


  protected isEquipped(itemId: string): boolean {
    return this.build().itemIds.includes(itemId);
  }

  protected selectHero(event: Event): void {
    const heroId = (event.target as HTMLSelectElement).value;
    this.updateBuild({ ...this.build(), heroId });
  }

  protected setArcanaCategory(categoryId: string): void {
    this.arcanaCategoryFilter.set(categoryId);
  }

  protected setCalculationProfile(event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    if (!this.calculationProfiles.some((profile) => profile.id === id)) return;
    this.saveCatalog({ ...this.catalog(), activeCalculationProfileId: id });
    this.statusMessage.set(this.t('Calculation profile selected'));
  }

  protected selectCalculationProfileForEditing(event: Event): void {
    const profile = this.calculationProfiles.find((candidate) => candidate.id === (event.target as HTMLSelectElement).value);
    if (profile) this.editCalculationProfile(profile);
  }

  protected addArcanaToBuild(arcana: Arcana): void {
    const arcanaIds = [...this.build().arcanaIds];
    if (this.arcanaCategoryCount(arcana.category) >= this.arcanaCategorySlots(arcana.category)) {
      this.errorMessage.set(this.t('All slots for this arcana category are filled.'));
      return;
    }
    this.updateBuild({ ...this.build(), arcanaIds: [...arcanaIds, arcana.id] });
    this.statusMessage.set(`${this.arcanaName(arcana)} ${this.t('Arcana added to build')}`);
    this.errorMessage.set('');
  }

  protected removeArcanaFromBuild(arcana: Arcana): void {
    const arcanaIds = [...this.build().arcanaIds];
    const selectedIndex = arcanaIds.indexOf(arcana.id);
    if (selectedIndex < 0) return;
    arcanaIds.splice(selectedIndex, 1);
    this.updateBuild({ ...this.build(), arcanaIds });
    this.statusMessage.set(`${this.arcanaName(arcana)} ${this.t('Arcana removed from build')}`);
    this.errorMessage.set('');
  }

  protected editCatalogArcana(arcana: Arcana): void {
    this.editingArcanaId.set(arcana.id);
    this.arcanaDraft.set({
      id: arcana.id,
      category: arcana.category,
      icon: arcana.icon,
      effects: structuredClone(arcana.effects),
      source: arcana.provenance?.source ?? '',
      note: arcana.provenance?.note ?? '',
      status: arcana.provenance?.status ?? 'user-edited',
    });
    this.arcanaTranslations.set(Object.fromEntries(this.locales().map((locale) => [
      locale.locale,
      structuredClone(locale.entities.arcanas[arcana.id] ?? { name: '' }),
    ])));
    this.errorMessage.set('');
  }

  protected editArcanaFromBuilder(arcana: Arcana): void {
    this.showArcanaEditor();
    this.editCatalogArcana(arcana);
  }

  protected startNewArcana(): void {
    this.editingArcanaId.set(null);
    this.arcanaDraft.set({
      id: '',
      category: this.arcanaCategoryFilter() || this.arcanaCategories[0]?.id || '',
      icon: '',
      effects: {},
      source: '',
      note: '',
      status: 'user-created',
    });
    this.arcanaTranslations.set(Object.fromEntries(this.locales().map((locale) => [locale.locale, { name: '' }])));
    this.errorMessage.set('');
  }

  protected updateArcanaEditorField(field: 'id' | 'category' | 'source' | 'note' | 'status', event: Event): void {
    const draft = this.arcanaDraft();
    if (!draft) return;
    const input = event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
    this.arcanaDraft.set({ ...draft, [field]: input.value });
  }

  protected async chooseArcanaIcon(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.iconLoading.set(true);
    try {
      if (!['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(file.type)) {
        throw new Error(this.t('Choose a PNG, JPEG, WebP or SVG image.'));
      }
      if (file.size > MAX_ITEM_ICON_BYTES) throw new Error(this.t('The image must be smaller than 512 KB.'));
      const icon = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error(this.t('Could not read the image file.')));
        reader.onerror = () => reject(new Error(this.t('Could not read the image file.')));
        reader.readAsDataURL(file);
      });
      this.arcanaDraft.update((draft) => draft ? { ...draft, icon } : draft);
      this.errorMessage.set('');
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : this.t('Could not read the image file.'));
    } finally {
      this.iconLoading.set(false);
      input.value = '';
    }
  }

  protected clearArcanaIcon(): void {
    this.arcanaDraft.update((draft) => draft ? { ...draft, icon: '' } : draft);
  }

  protected saveEditorArcana(): void {
    const draft = this.arcanaDraft();
    if (!draft) return;
    const nameForId = this.arcanaTranslations()[this.language()]?.name ?? '';
    const id = (this.editingArcanaId() ?? (draft.id.trim() || this.slug(nameForId))).trim();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
      this.errorMessage.set(this.t('Use a stable ID with lowercase letters, numbers and hyphens.'));
      return;
    }
    if (!this.arcanaCategories.some((category) => category.id === draft.category)) {
      this.errorMessage.set(this.t('Choose a valid arcana category.'));
      return;
    }
    if (this.catalog().arcanas.some((arcana) => arcana.id === id && arcana.id !== this.editingArcanaId())) {
      this.errorMessage.set(this.t('An arcana already uses this ID.'));
      return;
    }
    const translations = this.arcanaTranslations();
    for (const locale of this.locales()) {
      if (!translations[locale.locale]?.name?.trim()) {
        this.errorMessage.set(`${this.t('Add a name for every language.')}: ${locale.languageName}`);
        return;
      }
    }

    try {
      const arcana: Arcana = {
        id,
        category: draft.category,
        icon: draft.icon,
        effects: draft.effects,
        provenance: { source: draft.source.trim(), note: draft.note.trim(), status: draft.status.trim() || 'user-edited' },
      };
      const arcanas = this.editingArcanaId()
        ? this.catalog().arcanas.map((existing) => existing.id === this.editingArcanaId() ? arcana : existing)
        : [...this.catalog().arcanas, arcana];
      const catalog = validateCatalog({ ...this.catalog(), arcanas });
      const locales = this.locales().map((locale) => validateLocale({
        ...locale,
        entities: {
          ...locale.entities,
          arcanas: {
            ...locale.entities.arcanas,
            [id]: { ...translations[locale.locale], name: translations[locale.locale].name.trim() },
          },
        },
      }));
      this.saveCatalog(catalog);
      this.updateBuild(normalizeBuild(this.build(), catalog));
      this.locales.set(locales);
      this.store.saveLocales(locales);
      this.editingArcanaId.set(id);
      this.arcanaDraft.set({ ...draft, id });
      this.arcanaCategoryFilter.set(arcana.category);
      this.errorMessage.set('');
      this.statusMessage.set(this.t('Arcana saved locally'));
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : this.t('Could not save this arcana.'));
    }
  }

  protected deleteEditorArcana(): void {
    const id = this.editingArcanaId();
    if (!id) return;
    const catalog = validateCatalog({ ...this.catalog(), arcanas: this.catalog().arcanas.filter((arcana) => arcana.id !== id) });
    const locales = this.locales().map((locale) => {
      const arcanas = { ...locale.entities.arcanas };
      delete arcanas[id];
      return { ...locale, entities: { ...locale.entities, arcanas } };
    });
    this.saveCatalog(catalog);
    this.locales.set(locales);
    this.store.saveLocales(locales);
    this.updateBuild({ ...this.build(), arcanaIds: this.build().arcanaIds.filter((arcanaId) => arcanaId !== id) });
    this.startNewArcana();
    this.statusMessage.set(this.t('Arcana deleted'));
  }

  protected confirmDeleteArcana(): boolean {
    return typeof globalThis.confirm === 'function' && globalThis.confirm(this.t('Delete this arcana and remove it from builds?'));
  }

  protected renameBuild(event: Event): void {
    const name = (event.target as HTMLInputElement).value.trim() || this.t('Build without a title');
    this.updateBuild({ ...this.build(), name });
  }

  protected selectItem(itemId: string): void {
    const item = this.catalog().items.find((candidate) => candidate.id === itemId);
    if (item) {
      this.categoryFilter.set(item.category);
      this.equipmentLevel.set(item.tier);
    }
    this.selectedItemId.set(itemId);
    this.errorMessage.set('');
  }

  protected toggleItem(item: EquipmentItem): void {
    const current = this.build();
    if (current.itemIds.includes(item.id)) {
      this.updateBuild({ ...current, itemIds: current.itemIds.filter((id) => id !== item.id) });
      this.statusMessage.set(`${this.itemName(item)} ${this.t('Item removed from build')}`);
      return;
    }
    const maximumSlots = this.catalog().rules.buildSlots;
    if (current.itemIds.length >= maximumSlots) {
      this.errorMessage.set(this.t('The build already has all 6 slots filled.').replace('6', String(maximumSlots)));
      return;
    }
    this.updateBuild({ ...current, itemIds: [...current.itemIds, item.id] });
    this.statusMessage.set(`${this.itemName(item)} ${this.t('Item added to build')}`);
  }

  protected moveItem(index: number, direction: -1 | 1): void {
    const itemIds = [...this.build().itemIds];
    const destination = index + direction;
    if (index < 0 || destination < 0 || destination >= itemIds.length) return;

    [itemIds[index], itemIds[destination]] = [itemIds[destination], itemIds[index]];
    this.updateBuild({ ...this.build(), itemIds });
    this.statusMessage.set(this.t('Item order updated'));
  }

  protected setCategory(category: string): void {
    this.categoryFilter.set(category);
  }

  protected setEquipmentLevel(tierId: string): void {
    this.equipmentLevel.set(tierId);
  }

  protected recipeComponents(item: EquipmentItem): EquipmentItem[] {
    return item.recipe.map((id) => this.catalog().items.find((candidate) => candidate.id === id))
      .filter((candidate): candidate is EquipmentItem => candidate !== undefined);
  }

  protected upgradesFor(item: EquipmentItem): EquipmentItem[] {
    return this.catalog().items.filter((candidate) => candidate.id !== item.id && candidate.recipe.includes(item.id));
  }

  protected toggleBaseStats(): void {
    this.editingBaseStats.update((editing) => !editing);
  }

  protected startNewHero(): void {
    this.heroDraft.set({
      id: '',
      icon: '',
      baseStats: Object.fromEntries(this.statDefinitions.map((stat) => [stat.key, 0])) as HeroStats,
    });
    this.heroTranslations.set(Object.fromEntries(this.locales().map((locale) => [locale.locale, { name: '', role: '' }])));
    this.heroEditorOpen.set(true);
    this.errorMessage.set('');
  }

  protected closeHeroEditor(): void {
    this.heroEditorOpen.set(false);
    this.heroDraft.set(null);
    this.errorMessage.set('');
  }

  protected heroTranslationValue(localeId: string, field: 'name' | 'role'): string {
    return this.heroTranslations()[localeId]?.[field] ?? '';
  }

  protected updateHeroTranslation(localeId: string, field: 'name' | 'role', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    const current = this.heroTranslations()[localeId] ?? { name: '' };
    this.heroTranslations.update((translations) => ({
      ...translations,
      [localeId]: { ...current, [field]: value },
    }));
  }

  protected updateHeroId(event: Event): void {
    const id = (event.target as HTMLInputElement).value;
    this.heroDraft.update((draft) => draft ? { ...draft, id } : draft);
  }

  protected updateHeroBaseStat(stat: HeroStat, event: Event): void {
    const input = event.target as HTMLInputElement;
    const draft = this.heroDraft();
    if (!draft) return;
    const value = input.value === '' ? 0 : Number(input.value);
    if (!Number.isFinite(value) || value < 0) {
      this.errorMessage.set(this.t('Enter a valid base attribute greater than or equal to zero.'));
      return;
    }
    this.heroDraft.set({ ...draft, baseStats: { ...draft.baseStats, [stat]: value } });
    this.errorMessage.set('');
  }

  protected async chooseHeroIcon(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.iconLoading.set(true);
    try {
      if (!['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(file.type)) {
        throw new Error(this.t('Choose a PNG, JPEG, WebP or SVG image.'));
      }
      if (file.size > MAX_ITEM_ICON_BYTES) {
        throw new Error(this.t('The image must be smaller than 512 KB.'));
      }
      const icon = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error(this.t('Could not read the image file.')));
        reader.onerror = () => reject(new Error(this.t('Could not read the image file.')));
        reader.readAsDataURL(file);
      });
      this.heroDraft.update((draft) => draft ? { ...draft, icon } : draft);
      this.errorMessage.set('');
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : this.t('Could not read the image file.'));
    } finally {
      this.iconLoading.set(false);
      input.value = '';
    }
  }

  protected clearHeroIcon(): void {
    this.heroDraft.update((draft) => draft ? { ...draft, icon: '' } : draft);
  }

  protected saveHero(): void {
    const draft = this.heroDraft();
    if (!draft) return;
    const translations = this.heroTranslations();
    const id = (draft.id.trim() || this.slug(translations[this.language()]?.name ?? '')).trim();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
      this.errorMessage.set(this.t('Use a stable ID with lowercase letters, numbers and hyphens.'));
      return;
    }
    if (this.catalog().heroes.some((hero) => hero.id === id)) {
      this.errorMessage.set(this.t('A hero already uses this ID.'));
      return;
    }
    for (const locale of this.locales()) {
      if (!translations[locale.locale]?.name?.trim()) {
        this.errorMessage.set(`${this.t('Add a name for every language.')}: ${locale.languageName}`);
        return;
      }
    }

    try {
      const hero: Hero = {
        id,
        icon: draft.icon,
        baseStats: draft.baseStats,
        provenance: { status: 'user-created' },
      };
      const catalog = validateCatalog({ ...this.catalog(), heroes: [...this.catalog().heroes, hero] });
      const locales = this.locales().map((locale) => {
        const translated = translations[locale.locale];
        return validateLocale({
          ...locale,
          entities: {
            ...locale.entities,
            heroes: {
              ...locale.entities.heroes,
              [id]: { name: translated.name.trim(), role: translated.role?.trim() ?? '' },
            },
          },
        });
      });
      this.saveCatalog(catalog);
      this.locales.set(locales);
      this.store.saveLocales(locales);
      this.updateBuild({ ...this.build(), heroId: id });
      this.closeHeroEditor();
      this.statusMessage.set(this.t('Hero saved locally'));
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : this.t('Could not save this hero.'));
    }
  }

  protected updateBaseStat(stat: HeroStat, event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    if (!Number.isFinite(value) || value < 0) {
      this.errorMessage.set(this.t('Enter a valid base attribute greater than or equal to zero.'));
      return;
    }
    const updatedHero = { ...this.activeHero, baseStats: { ...this.activeHero.baseStats, [stat]: value } };
    const updatedCatalog: GameCatalog = {
      ...this.catalog(),
      heroes: this.catalog().heroes.map((hero) => (hero.id === updatedHero.id ? updatedHero : hero)),
    };
    this.saveCatalog(updatedCatalog);
    this.errorMessage.set('');
    this.statusMessage.set(this.t('Base attributes updated'));
  }

  protected clearBuild(): void {
    this.updateBuild({ ...this.build(), name: this.t('Build without a title'), itemIds: [], arcanaIds: [] });
    this.statusMessage.set(this.t('Build cleared'));
    this.errorMessage.set('');
  }

  protected exportBackup(): void {
    const backup = {
      format: 'honor-of-kings-workspace',
      version: 4,
      exportedAt: new Date().toISOString(),
      catalog: this.catalog(),
      locale: this.activeLocale,
      build: this.build(),
      intro: this.introSettingsStore.load(),
    };
    this.downloadJson(backup, `honor-of-kings-backup-${this.language()}.json`);
    this.statusMessage.set(this.t('JSON backup downloaded'));
  }

  protected async importBackup(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      const workspace = this.isRecord(parsed) && parsed['format'] === 'honor-of-kings-workspace' ? parsed : undefined;
      if (!workspace && this.isRecord(parsed) && Array.isArray(parsed['profiles']) && typeof parsed['activeProfileId'] === 'string') {
        const catalog = validateCatalog({
          ...this.catalog(),
          calculationProfiles: parsed['profiles'],
          activeCalculationProfileId: parsed['activeProfileId'],
        });
        this.saveCatalog(catalog);
        this.errorMessage.set('');
        this.statusMessage.set(this.t('Calculation profiles imported successfully'));
        return;
      }
      const catalog = this.store.refreshCatalog(validateCatalog(workspace ? workspace['catalog'] : parsed));
      const build = normalizeBuild(workspace ? workspace['build'] : this.build(), catalog);
      const introSettings = workspace?.['intro'] === undefined ? undefined : validateIntroSettings(workspace['intro']);
      const importedLocales = workspace && Array.isArray(workspace['locales'])
        ? workspace['locales'].map((locale) => validateLocale(locale))
        : this.locales();
      const locales = [...importedLocales];
      const importedLocale = workspace?.['locale'] === undefined ? undefined : validateLocale(workspace['locale']);
      if (importedLocale) {
        const existing = locales.findIndex((locale) => locale.locale.toLowerCase() === importedLocale.locale.toLowerCase());
        if (existing >= 0) locales[existing] = importedLocale;
        else locales.push(importedLocale);
      }
      for (const defaultLocale of DEFAULT_LOCALES) {
        if (!locales.some((locale) => locale.locale.toLowerCase() === defaultLocale.locale.toLowerCase())) {
          locales.push(defaultLocale);
        }
      }
      this.saveCatalog(catalog);
      if (introSettings) this.introSettingsStore.save(introSettings);
      if (!catalog.rules.categories.some((category) => category.id === this.categoryFilter())) {
        this.categoryFilter.set(catalog.rules.categories[0]?.id ?? '');
      }
      if (!catalog.rules.tiers.some((tier) => tier.id === this.equipmentLevel())) {
        this.equipmentLevel.set(catalog.rules.tiers.find((tier) => tier.id === 'advanced')?.id ?? catalog.rules.tiers[0]?.id ?? '');
      }
      if (!catalog.rules.arcanaCategories.some((category) => category.id === this.arcanaCategoryFilter())) {
        this.arcanaCategoryFilter.set(catalog.rules.arcanaCategories[0]?.id ?? '');
      }
      this.store.saveLocales(locales);
      const mergedLocales = this.store.loadLocales();
      this.locales.set(mergedLocales);
      this.store.saveLocales(mergedLocales);
      this.updateBuild(build);
      this.selectedItemId.set('');
      this.errorMessage.set('');
      this.statusMessage.set(this.t('Data imported successfully'));
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : this.t('Could not read the JSON file.'));
    } finally {
      input.value = '';
    }
  }

  private updateBuild(build: BuildConfiguration): void {
    this.build.set(build);
    this.store.saveBuild(build);
  }

  private saveCatalog(catalog: GameCatalog): void {
    this.catalog.set(catalog);
    this.store.saveCatalog(catalog);
  }

  private downloadJson(data: unknown, filename: string): void {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }
}
