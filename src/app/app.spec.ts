import { TestBed } from '@angular/core/testing';
import { afterEach, vi } from 'vitest';
import { App } from './app';
import { DEFAULT_LOCALES, GameDataStore } from './game-data';

describe('App', () => {
  afterEach(() => vi.restoreAllMocks());
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('renders the builder without showing the final-stat panel in the impact column', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Equipamiento');
    expect(compiled.querySelectorAll('[data-testid^="item-card-"]').length).toBe(20);
    expect(compiled.querySelector('.stats-panel')).toBeNull();
    expect(compiled.querySelector('.quick-stat')).toBeNull();
    expect(compiled.querySelector('[data-testid="final-stats-dialog"]')).toBeNull();
    expect(compiled.querySelector('.impact-item')).toBeNull();
    expect(compiled.querySelector('.empty-impact')?.textContent).toContain('Selecciona un equipamiento.');
    expect(compiled.querySelector('.empty-impact-icon')).toBeTruthy();
  });

  it('opens the selected object in the editor from the impact panel', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    compiled.querySelector<HTMLButtonElement>('[data-testid="item-card-axe-of-torment"] .item-details')?.click();
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('[data-testid="edit-selected-item"]')?.click();
    fixture.detectChanges();

    expect(compiled.querySelector('[data-testid="item-editor"]')).toBeTruthy();
    expect(compiled.querySelector('[data-testid="editor-item-axe-of-torment"]')?.classList.contains('selected')).toBe(true);
    expect(compiled.querySelector<HTMLInputElement>('[data-testid="item-name-es"]')?.value).toBe('Hacha del Tormento');
    expect(compiled.querySelector('.item-form-panel input[type="url"]')).toBeNull();
    expect(compiled.querySelector('.editor-image-preview img')?.getAttribute('src')).toBe('assets/items/axe-of-torment.png');
  });

  it('creates a localized hero from the hero selector and selects it for the build', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const setInput = (selector: string, value: string): void => {
      const input = compiled.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };

    compiled.querySelector<HTMLButtonElement>('[data-testid="add-hero"]')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('[data-testid="hero-editor"]')).toBeTruthy();

    setInput('[data-testid="hero-id"]', 'test-guardian');
    setInput('[data-testid="hero-name-es"]', 'Guardián de prueba');
    setInput('[data-testid="hero-name-en"]', 'Test Guardian');
    setInput('[data-testid="hero-name-zh-CN"]', '测试守护者');
    setInput('[data-testid="hero-role-es"]', 'Tanque');
    setInput('[data-testid="hero-role-en"]', 'Tank');
    setInput('[data-testid="hero-role-zh-CN"]', '坦克');
    const attackInput = compiled.querySelector<HTMLInputElement>('[data-testid="hero-stat-physicalAttack"]')!;
    attackInput.value = '125';
    attackInput.dispatchEvent(new Event('change', { bubbles: true }));
    compiled.querySelector<HTMLButtonElement>('[data-testid="save-hero"]')?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    const savedCatalog = JSON.parse(localStorage.getItem('honor-of-kings.catalog.v3') ?? '{}');
    const savedLocales = JSON.parse(localStorage.getItem('honor-of-kings.languages.v1') ?? '[]');
    const savedBuild = JSON.parse(localStorage.getItem('honor-of-kings.build.v1') ?? '{}');
    expect(savedCatalog.heroes.find((hero: { id: string }) => hero.id === 'test-guardian').baseStats.physicalAttack).toBe(125);
    expect(savedLocales.find((locale: { locale: string }) => locale.locale === 'es').entities.heroes['test-guardian'].name).toBe('Guardián de prueba');
    expect(savedLocales.find((locale: { locale: string }) => locale.locale === 'en').entities.heroes['test-guardian'].name).toBe('Test Guardian');
    expect(savedLocales.find((locale: { locale: string }) => locale.locale === 'zh-CN').entities.heroes['test-guardian'].name).toBe('测试守护者');
    expect(savedBuild.heroId).toBe('test-guardian');
    expect(compiled.querySelector<HTMLSelectElement>('#hero-select')?.value).toBe('test-guardian');
    expect(compiled.querySelector('[data-testid="hero-editor"]')).toBeNull();
  });

  it('creates a localized arcana, equips copies within its color slots and exports the full configuration', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const setInput = (selector: string, value: string): void => {
      const input = compiled.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };

    compiled.querySelector<HTMLButtonElement>('[data-testid="manage-arcanas"]')?.click();
    fixture.detectChanges();
    setInput('[data-testid="arcana-id"]', 'test-mark');
    setInput('[data-testid="arcana-name-es"]', 'Marca de prueba');
    setInput('[data-testid="arcana-name-en"]', 'Test Mark');
    setInput('[data-testid="arcana-name-zh-CN"]', '测试印记');
    setInput('[data-testid="arcana-effect-flat-physicalAttack"]', '25');
    compiled.querySelector<HTMLButtonElement>('[data-testid="save-arcana"]')?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    const savedCatalog = JSON.parse(localStorage.getItem('honor-of-kings.catalog.v3') ?? '{}');
    const savedLocales = JSON.parse(localStorage.getItem('honor-of-kings.languages.v1') ?? '[]');
    expect(savedCatalog.arcanas).toContainEqual(expect.objectContaining({ id: 'test-mark', category: 'red', effects: { physicalAttack: { flat: 25 } } }));
    expect(savedLocales.find((locale: { locale: string }) => locale.locale === 'es').entities.arcanas['test-mark'].name).toBe('Marca de prueba');
    expect(savedLocales.find((locale: { locale: string }) => locale.locale === 'en').entities.arcanas['test-mark'].name).toBe('Test Mark');
    expect(savedLocales.find((locale: { locale: string }) => locale.locale === 'zh-CN').entities.arcanas['test-mark'].name).toBe('测试印记');

    compiled.querySelector<HTMLButtonElement>('.sidebar nav button')?.click();
    fixture.detectChanges();
    const card = compiled.querySelector<HTMLElement>('[data-testid="arcana-card-test-mark"]')!;
    const addButton = card.querySelectorAll<HTMLButtonElement>('.arcana-quantity button')[1];
    addButton.click();
    fixture.detectChanges();
    compiled.querySelector<HTMLElement>('[data-testid="arcana-card-test-mark"]')!
      .querySelectorAll<HTMLButtonElement>('.arcana-quantity button')[1].click();
    fixture.detectChanges();

    const savedBuild = JSON.parse(localStorage.getItem('honor-of-kings.build.v1') ?? '{}');
    expect(savedBuild.arcanaIds).toEqual(['test-mark', 'test-mark']);
    expect(compiled.querySelector('[data-testid="arcana-loadout"]')?.textContent).toContain('+50');

    const createObjectUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup');
    const revokeObjectUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    compiled.querySelector<HTMLButtonElement>('.topbar .button-primary')?.click();
    const blob = createObjectUrl.mock.calls[0][0] as Blob;
    const backup = JSON.parse(await blob.text());

    expect(backup.version).toBe(4);
    expect(backup.intro).toEqual({ mode: 'cinematic', portraitDataUrl: null });
    expect(backup.catalog.arcanas).toContainEqual(expect.objectContaining({ id: 'test-mark' }));
    expect(backup.locale.entities.arcanas['test-mark'].name).toBe('Marca de prueba');
    expect(backup.locales).toBeUndefined();
    expect(backup.build.arcanaIds).toEqual(['test-mark', 'test-mark']);
    expect(backup.catalog.activeCalculationProfileId).toBe('current-estimate');
    expect(backup.catalog.calculationProfiles[0].id).toBe('current-estimate');
    expect(backup.locale.locale).toBe('es');
    expect(revokeObjectUrl).toHaveBeenCalled();
    expect(anchorClick).toHaveBeenCalled();
  });

  it('imports arcana data and named calculation profiles from a full workspace backup', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const store = new GameDataStore();
    const catalog = store.loadCatalog();
    catalog.metadata = { ...catalog.metadata, dataRevision: 8 };
    catalog.rules.stats = catalog.rules.stats.filter((stat) =>
      !['physicalPierce', 'magicPierce', 'criticalDamage'].includes(stat.key),
    );
    catalog.arcanas = [{
      id: 'imported-red-mark',
      category: 'red',
      icon: 'assets/arcanas/imported-red-mark.svg',
      effects: { physicalAttack: { flat: 3 } },
    }];
    catalog.calculationProfiles = [...catalog.calculationProfiles, {
      id: 'imported-test-profile',
      label: 'Imported test profile',
      stats: { movementSpeed: { percentBasis: 'base', percentAggregation: 'multiplicative', rounding: 'nearest', minimum: 0 } },
    }];
    catalog.activeCalculationProfileId = 'imported-test-profile';
    const workspace = {
      format: 'honor-of-kings-workspace',
      version: 2,
      catalog,
      locales: store.loadLocales().filter((locale) => locale.locale !== 'zh-CN'),
      intro: { mode: 'light', portraitDataUrl: 'data:image/png;base64,AA==' },
      build: { name: 'Imported build', heroId: catalog.heroes[0].id, itemIds: ['axe-of-torment'], arcanaIds: ['imported-red-mark'] },
    };
    const file = new File([JSON.stringify(workspace)], 'workspace.json', { type: 'application/json' });
    const fileInput = compiled.querySelector<HTMLInputElement>('[data-testid="backup-import-file"]')!;
    Object.defineProperty(fileInput, 'files', { configurable: true, value: [file] });
    fileInput.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    fixture.detectChanges();

    const savedCatalog = JSON.parse(localStorage.getItem('honor-of-kings.catalog.v3') ?? '{}');
    const savedBuild = JSON.parse(localStorage.getItem('honor-of-kings.build.v1') ?? '{}');
    expect(JSON.parse(localStorage.getItem('honor-of-kings.intro.v1') ?? '{}')).toEqual(workspace.intro);
    expect(savedCatalog.arcanas).toHaveLength(31);
    expect(savedCatalog.arcanas).toContainEqual(expect.objectContaining({ id: 'imported-red-mark', effects: { physicalAttack: { flat: 3 } } }));
    expect(savedCatalog.rules.stats.map((stat: { key: string }) => stat.key)).toEqual(expect.arrayContaining(['physicalPierce', 'magicPierce', 'criticalDamage']));
    expect(savedCatalog.calculationProfiles).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'imported-test-profile', stats: { movementSpeed: expect.objectContaining({ percentBasis: 'base' }) } }),
    ]));
    expect(savedCatalog.activeCalculationProfileId).toBe('imported-test-profile');
    expect(savedCatalog.heroes).toHaveLength(1);
    expect(savedCatalog.items).toHaveLength(114);
    expect(savedCatalog.rules.categories.length).toBeGreaterThan(0);
    expect(savedBuild.itemIds).toEqual(['axe-of-torment']);
    expect(savedBuild.arcanaIds).toEqual(['imported-red-mark']);
    expect(savedBuild.name).toBe('Imported build');
    expect(JSON.parse(localStorage.getItem('honor-of-kings.languages.v1') ?? '[]').map((locale: { locale: string }) => locale.locale))
      .toEqual(['es', 'en', 'zh-CN']);
    expect(compiled.querySelector('[role="alert"]')).toBeNull();
  });

  it('imports a selected-language backup without replacing other installed languages', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const store = new GameDataStore();
    const catalog = store.loadCatalog();
    catalog.arcanas = [{
      id: 'imported-blue-mark',
      category: 'blue',
      icon: 'assets/arcanas/imported-blue-mark.svg',
      effects: { movementSpeed: { percent: 0.01 } },
    }];
    const spanish = store.loadLocales().find((locale) => locale.locale === 'es')!;
    const workspace = {
      format: 'honor-of-kings-workspace',
      version: 3,
      catalog,
      locale: {
        ...spanish,
        messages: { ...spanish.messages, Equipment: 'Equipamiento importado' },
        entities: {
          ...spanish.entities,
          arcanas: { 'imported-blue-mark': { name: 'Marca azul importada' } },
        },
      },
      build: { name: 'Build importada', heroId: catalog.heroes[0].id, itemIds: [], arcanaIds: ['imported-blue-mark'] },
    };
    const file = new File([JSON.stringify(workspace)], 'workspace-es.json', { type: 'application/json' });
    const fileInput = compiled.querySelector<HTMLInputElement>('[data-testid="backup-import-file"]')!;
    Object.defineProperty(fileInput, 'files', { configurable: true, value: [file] });
    fileInput.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    fixture.detectChanges();

    const savedCatalog = JSON.parse(localStorage.getItem('honor-of-kings.catalog.v3') ?? '{}');
    const savedBuild = JSON.parse(localStorage.getItem('honor-of-kings.build.v1') ?? '{}');
    const savedLocales = JSON.parse(localStorage.getItem('honor-of-kings.languages.v1') ?? '[]');
    expect(savedCatalog.arcanas).toEqual([expect.objectContaining({ id: 'imported-blue-mark' })]);
    expect(savedBuild.arcanaIds).toEqual(['imported-blue-mark']);
    expect(savedLocales.map((locale: { locale: string }) => locale.locale)).toEqual(['es', 'en', 'zh-CN']);
    expect(savedLocales.find((locale: { locale: string }) => locale.locale === 'es').messages.Equipment).toBe('Equipamiento importado');
    expect(savedLocales.find((locale: { locale: string }) => locale.locale === 'en').messages.Equipment).toBe('Equipment');
    expect(savedLocales.find((locale: { locale: string }) => locale.locale === 'zh-CN').messages.Equipment).toBe('装备');
    expect(compiled.querySelector('[role="alert"]')).toBeNull();
  });

  it('exports only the currently selected language in a complete backup', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const createObjectUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup-zh');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    Array.from(compiled.querySelectorAll<HTMLButtonElement>('.language-switch button'))
      .find((button) => button.textContent?.trim() === 'zh-CN')?.click();
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('.topbar .button-primary')?.click();

    const backup = JSON.parse(await (createObjectUrl.mock.calls[0][0] as Blob).text());
    const downloadedAnchor = anchorClick.mock.contexts[0] as HTMLAnchorElement;
    expect(backup.locale.locale).toBe('zh-CN');
    expect(backup.locales).toBeUndefined();
    expect(backup.catalog).toHaveProperty('arcanas');
    expect(backup.catalog).toHaveProperty('calculationProfiles');
    expect(backup.build).toBeTruthy();
    expect(downloadedAnchor.download).toBe('honor-of-kings-backup-zh-CN.json');
  });

  it('includes a complete Simplified Chinese locale in the default language list', () => {
    const store = new GameDataStore();
    const catalog = store.loadCatalog();
    const chinese = store.loadLocales().find((locale) => locale.locale === 'zh-CN');

    expect(chinese?.languageName).toBe('简体中文');
    expect(chinese?.messages['Equipment']).toBe('装备');
    expect(chinese?.messages['Save hero']).toBe('保存英雄');
    expect(Object.keys(chinese?.messages ?? {}).sort()).toEqual(
      Object.keys(DEFAULT_LOCALES.find((locale) => locale.locale === 'en')?.messages ?? {}).sort(),
    );
    expect(chinese?.entities.heroes[catalog.heroes[0].id]?.name).toBe('德瓦拉');
    expect(Object.keys(chinese?.entities.items ?? {}).sort()).toEqual(catalog.items.map((item) => item.id).sort());
    expect(Object.keys(chinese?.entities.arcanas ?? {}).sort()).toEqual(catalog.arcanas.map((arcana) => arcana.id).sort());
  });

  it('switches the builder to Chinese and displays localized item names', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const chineseButton = Array.from(compiled.querySelectorAll<HTMLButtonElement>('.language-switch button'))
      .find((button) => button.textContent?.trim() === 'zh-CN');
    chineseButton?.click();
    fixture.detectChanges();

    expect(compiled.querySelector('h1')?.textContent).toContain('装备');
    expect(compiled.querySelector('[data-testid="item-card-axe-of-torment"] .item-copy strong')?.textContent).toContain('痛苦之斧');
    expect(document.documentElement.lang).toBe('zh-CN');
  });

  it('lets the user select and persist a named calculation profile', async () => {
    const store = TestBed.inject(GameDataStore);
    const catalog = store.loadCatalog();
    catalog.calculationProfiles.push({
      id: 'base-only-movement',
      label: 'Base-only movement experiment',
      stats: { movementSpeed: { percentBasis: 'base', percentAggregation: 'additive', rounding: 'none' } },
    });
    store.saveCatalog(catalog);

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const selector = compiled.querySelector<HTMLSelectElement>('[data-testid="calculation-profile-select"]')!;
    selector.value = 'base-only-movement';
    selector.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();

    const savedCatalog = JSON.parse(localStorage.getItem('honor-of-kings.catalog.v3') ?? '{}');
    expect(savedCatalog.activeCalculationProfileId).toBe('base-only-movement');
    expect(compiled.querySelector<HTMLSelectElement>('[data-testid="calculation-profile-select"]')?.value).toBe('base-only-movement');
  });

  it('creates a calculation-profile hypothesis and edits formulas per attribute in the formulas screen', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    Array.from(compiled.querySelectorAll<HTMLButtonElement>('.sidebar nav button')).find((button) => button.textContent?.includes('Fórmulas'))?.click();
    fixture.detectChanges();

    expect(compiled.querySelector('[data-testid="calculation-profiles-page"]')).toBeTruthy();
    expect(compiled.querySelector('[data-testid="calculation-rule-movementSpeed"]')?.textContent).toContain('bonos planos');
    compiled.querySelector<HTMLButtonElement>('[data-testid="calculation-profiles-page"] .calculation-manager-actions .button')?.click();
    fixture.detectChanges();

    const id = compiled.querySelector<HTMLInputElement>('[data-testid="calculation-profile-id"]')!;
    id.value = 'movement-base-test';
    id.dispatchEvent(new Event('input', { bubbles: true }));
    const name = compiled.querySelector<HTMLInputElement>('[data-testid="calculation-profile-name"]')!;
    name.value = 'Movement base test';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    const basis = compiled.querySelector<HTMLSelectElement>('[data-testid="rule-basis-movementSpeed"]')!;
    basis.value = 'base';
    basis.dispatchEvent(new Event('change', { bubbles: true }));
    const aggregation = compiled.querySelector<HTMLSelectElement>('[data-testid="rule-aggregation-movementSpeed"]')!;
    aggregation.value = 'multiplicative';
    aggregation.dispatchEvent(new Event('change', { bubbles: true }));
    compiled.querySelector<HTMLButtonElement>('[data-testid="save-calculation-profile"]')?.click();
    fixture.detectChanges();

    const savedCatalog = JSON.parse(localStorage.getItem('honor-of-kings.catalog.v3') ?? '{}');
    const savedProfile = savedCatalog.calculationProfiles.find((profile: { id: string }) => profile.id === 'movement-base-test');
    expect(savedProfile.stats.movementSpeed).toMatchObject({ percentBasis: 'base', percentAggregation: 'multiplicative' });
    expect(savedCatalog.activeCalculationProfileId).toBe('movement-base-test');
    expect(compiled.querySelector('[data-testid="calculation-rule-movementSpeed"]')?.textContent).toContain('producto de factores porcentuales');
  });

  it('imports a standalone calculation-profile JSON without replacing the other catalog data', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const profileDocument = {
      activeProfileId: 'base-only-movement',
      profiles: [{
        id: 'base-only-movement',
        label: 'Base-only movement experiment',
        stats: { movementSpeed: { percentBasis: 'base', percentAggregation: 'additive', rounding: 'none' } },
      }],
    };
    const input = compiled.querySelector<HTMLInputElement>('[data-testid="backup-import-file"]')!;
    Object.defineProperty(input, 'files', { configurable: true, value: [new File([JSON.stringify(profileDocument)], 'calculation-profiles.json', { type: 'application/json' })] });
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
    fixture.detectChanges();

    const savedCatalog = JSON.parse(localStorage.getItem('honor-of-kings.catalog.v3') ?? '{}');
    expect(savedCatalog.activeCalculationProfileId).toBe('base-only-movement');
    expect(savedCatalog.calculationProfiles).toEqual(profileDocument.profiles);
    expect(savedCatalog.heroes.length).toBeGreaterThan(0);
    expect(savedCatalog.items.length).toBeGreaterThan(0);
    expect(compiled.querySelector('[data-testid="calculation-profile-control"]')?.textContent).toContain('Base-only movement experiment');
  });

  it('adds a localized equipment section and assigns an existing object to it', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const setInput = (selector: string, value: string): void => {
      const input = compiled.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };

    Array.from(compiled.querySelectorAll('.sidebar nav button')).find((button) => button.textContent?.includes('Objetos'))
      ?.dispatchEvent(new Event('click', { bubbles: true }));
    fixture.detectChanges();
    setInput('[data-testid="tier-name-es"]', 'Reliquias');
    setInput('[data-testid="tier-name-en"]', 'Relics');
    setInput('[data-testid="tier-name-zh-CN"]', '遗物');
    compiled.querySelector<HTMLButtonElement>('[data-testid="add-tier"]')?.click();
    fixture.detectChanges();

    compiled.querySelector<HTMLButtonElement>('[data-testid="editor-item-axe-of-torment"]')?.click();
    fixture.detectChanges();
    const tierSelect = compiled.querySelector<HTMLSelectElement>('[data-testid="item-tier"]')!;
    tierSelect.value = 'custom-relics';
    tierSelect.dispatchEvent(new Event('change', { bubbles: true }));
    compiled.querySelector<HTMLButtonElement>('[data-testid="save-item"]')?.click();
    fixture.detectChanges();

    const savedCatalog = JSON.parse(localStorage.getItem('honor-of-kings.catalog.v3') ?? '{}');
    const savedLocales = JSON.parse(localStorage.getItem('honor-of-kings.languages.v1') ?? '[]');
    expect(savedCatalog.rules.tiers.some((tier: { id: string }) => tier.id === 'custom-relics')).toBe(true);
    expect(savedCatalog.items.find((item: { id: string }) => item.id === 'axe-of-torment').tier).toBe('custom-relics');
    expect(savedLocales.find((locale: { locale: string }) => locale.locale === 'es').messages['equipment-tier:custom-relics']).toBe('Reliquias');
    expect(savedLocales.find((locale: { locale: string }) => locale.locale === 'en').messages['equipment-tier:custom-relics']).toBe('Relics');
    expect(savedLocales.find((locale: { locale: string }) => locale.locale === 'zh-CN').messages['equipment-tier:custom-relics']).toBe('遗物');
  });

  it('creates a localized item with an uploaded icon, effects and recipe in the item editor', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const setInput = (selector: string, value: string): void => {
      const input = compiled.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };

    Array.from(compiled.querySelectorAll('.sidebar nav button')).find((button) => button.textContent?.includes('Objetos'))?.dispatchEvent(new Event('click', { bubbles: true }));
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('[data-testid="new-item"]')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('.item-form-panel input[type="url"]')).toBeNull();

    setInput('[data-testid="item-name-es"]', 'Botas de prueba');
    setInput('[data-testid="item-name-en"]', 'Test Boots');
    setInput('[data-testid="item-name-zh-CN"]', '测试靴子');
    setInput('[data-testid="item-cost"]', '450');
    compiled.querySelector<HTMLSelectElement>('[data-testid="item-category"]')!.value = 'movement';
    compiled.querySelector<HTMLSelectElement>('[data-testid="item-category"]')!.dispatchEvent(new Event('change', { bubbles: true }));
    compiled.querySelector<HTMLSelectElement>('[data-testid="item-tier"]')!.value = 'advanced';
    compiled.querySelector<HTMLSelectElement>('[data-testid="item-tier"]')!.dispatchEvent(new Event('change', { bubbles: true }));
    setInput('[aria-label="Ataque físico · Valor plano"]', '25');

    const component = compiled.querySelector<HTMLInputElement>('.recipe-component-option input')!;
    component.checked = true;
    component.dispatchEvent(new Event('change', { bubbles: true }));
    const imageInput = compiled.querySelector<HTMLInputElement>('[data-testid="item-image"]')!;
    const image = new File(['sample icon'], 'boots.png', { type: 'image/png' });
    Object.defineProperty(imageInput, 'files', { configurable: true, value: [image] });
    expect(imageInput.files?.[0]).toBe(image);
    imageInput.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => {
      expect((fixture.componentInstance as unknown as { iconLoading: () => boolean }).iconLoading()).toBe(false);
    });
    fixture.detectChanges();
    expect(compiled.querySelector('[role="alert"]')?.textContent).toBeFalsy();
    expect(compiled.querySelector('.editor-image-preview img')?.getAttribute('src')).toMatch(/^data:image\/png;base64,/);

    compiled.querySelector<HTMLButtonElement>('[data-testid="save-item"]')?.click();
    fixture.detectChanges();

    const savedCatalog = JSON.parse(localStorage.getItem('honor-of-kings.catalog.v3') ?? '{}');
    const savedItem = savedCatalog.items.find((item: { id: string }) => item.id === 'botas-de-prueba');
    const savedLocales = JSON.parse(localStorage.getItem('honor-of-kings.languages.v1') ?? '[]');
    expect(savedItem).toMatchObject({
      category: 'movement',
      tier: 'advanced',
      cost: 450,
      effects: { physicalAttack: { flat: 25 } },
    });
    expect(savedItem.recipe).toHaveLength(1);
    expect(savedItem.icon).toMatch(/^data:image\/png;base64,/);
    expect(savedItem.provenance.source).toBeUndefined();
    expect(savedLocales.find((locale: { locale: string }) => locale.locale === 'es').entities.items['botas-de-prueba'].name).toBe('Botas de prueba');
    expect(savedLocales.find((locale: { locale: string }) => locale.locale === 'en').entities.items['botas-de-prueba'].name).toBe('Test Boots');
    expect(savedLocales.find((locale: { locale: string }) => locale.locale === 'zh-CN').entities.items['botas-de-prueba'].name).toBe('测试靴子');
    expect(compiled.querySelector('[role="alert"]')).toBeNull();
  });

  it('uses the game categories directly without an all-items filter', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const categories = Array.from(compiled.querySelectorAll('[data-testid="item-category-tabs"] button')).map((button) => button.textContent?.trim());

    expect(categories).not.toContain('Todos');
    expect(categories).not.toContain('All');
    expect(compiled.querySelector('[data-testid="item-category-tabs"] button.selected')?.textContent?.trim()).toBe('Físico');
    expect(compiled.querySelectorAll('[data-testid^="item-card-"]').length).toBe(20);
    expect(Array.from(compiled.querySelectorAll('.equipment-level-tabs button')).map((button) => button.textContent?.trim()))
      .toEqual(['Avanzado', 'Básico']);
  });

  it('imports shared item data and localized names through separate JSON documents', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const catalog = new GameDataStore().loadCatalog();
    catalog.items.push({
      id: 'custom-import-blade',
      category: 'physical',
      tier: 'basic',
      cost: 475,
      icon: 'assets/items/custom-blade.webp',
      effects: { physicalAttack: { flat: 25 } },
      recipe: [],
    });
    catalog.items.find((item) => item.id === 'dagger')!.icon = 'assets/items/custom-dagger.webp';
    const locales = new GameDataStore().loadLocales().map((locale) => ({
      ...locale,
      entities: {
        ...locale.entities,
        items: {
          ...locale.entities.items,
          'custom-import-blade': { name: locale.locale === 'es' ? 'Hoja Importada' : locale.locale === 'zh-CN' ? '自定义刀刃' : 'Imported Blade' },
        },
      },
    }));
    const workspace = { format: 'honor-of-kings-workspace', version: 2, catalog, locales };
    const file = new File([JSON.stringify(workspace)], 'catalog.json', { type: 'application/json' });
    const fileInput = compiled.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(fileInput, 'files', { configurable: true, value: [file] });
    fileInput.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    fixture.detectChanges();

    compiled.querySelector<HTMLButtonElement>('.equipment-level-tabs button:nth-child(2)')?.click();
    fixture.detectChanges();
    const itemCard = compiled.querySelector('[data-testid="item-card-custom-import-blade"]')!;
    expect(itemCard.querySelector('.item-copy strong')?.textContent).toContain('Hoja Importada');
    expect(itemCard.querySelector('app-equipment-icon img')?.getAttribute('src')).toBe('assets/items/custom-blade.webp');
    expect(compiled.querySelector('[data-testid="item-card-dagger"] app-equipment-icon img')?.getAttribute('src')).toBe('assets/items/custom-dagger.webp');

    compiled.querySelector<HTMLButtonElement>('.language-switch button:nth-child(2)')?.click();
    fixture.detectChanges();
    expect(itemCard.querySelector('.item-copy strong')?.textContent).toContain('Imported Blade');
    expect(JSON.parse(localStorage.getItem('honor-of-kings.catalog.v3') ?? '{}').items.at(-1).id).toBe('custom-import-blade');
    expect(JSON.parse(localStorage.getItem('honor-of-kings.languages.v1') ?? '[]').find((locale: { locale: string }) => locale.locale === 'en').entities.items['custom-import-blade'].name).toBe('Imported Blade');
  });

  it('adds a language through the plus control and persists its JSON document', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    compiled.querySelector<HTMLButtonElement>('.add-language-button')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('.language-manager-modal')?.textContent).toContain('Los archivos fuente se separan por idioma y dominio');
    expect(compiled.querySelector('.language-manager-modal')?.textContent).toContain('languages/<locale>/items/<tier>.json');
    expect(compiled.querySelector('.language-json-example')?.textContent).toContain('"recipe": []');

    const english = new GameDataStore().loadLocales().find((locale) => locale.locale === 'en')!;
    const portuguese = {
      ...english,
      locale: 'pt-BR',
      languageName: 'Português',
      messages: { ...english.messages, Equipment: 'Equipamento' },
    };
    const file = new File([JSON.stringify(portuguese)], 'pt-BR.json', { type: 'application/json' });
    const languageInput = compiled.querySelectorAll<HTMLInputElement>('input[type="file"]')[1];
    Object.defineProperty(languageInput, 'files', { configurable: true, value: [file] });
    languageInput.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(compiled.querySelector('h1')?.textContent).toContain('Equipamento');
    expect(compiled.querySelector('.language-switch')?.textContent).toContain('pt-BR');
    expect(document.documentElement.lang).toBe('pt-BR');
    expect(JSON.parse(localStorage.getItem('honor-of-kings.languages.v1') ?? '[]').some((locale: { locale: string }) => locale.locale === 'pt-BR')).toBe(true);
  });

  it('localizes advanced and basic item names in Spanish and English', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('[data-testid="item-card-shadow-ripper"] .item-copy strong')?.textContent).toContain('Destripador de Sombras');
    compiled.querySelector<HTMLButtonElement>('.language-switch button:nth-child(2)')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('[data-testid="item-card-shadow-ripper"] .item-copy strong')?.textContent).toContain('Shadow Ripper');

    compiled.querySelector<HTMLButtonElement>('.language-switch button:nth-child(1)')?.click();
    compiled.querySelector<HTMLButtonElement>('.equipment-level-tabs button:nth-child(2)')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('[data-testid="item-card-twinblades-of-destruction"] .item-copy strong')?.textContent).toContain('Espadas Gemelas de la Destrucción');
  });

  it('keeps inventory cards compact and shows item details without source links', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const doomsday = compiled.querySelector('[data-testid="item-card-doomsday"]')!;

    expect(doomsday.textContent).not.toContain('Passive - Destruction');
    expect(doomsday.textContent).not.toContain('Receta:');
    const icon = doomsday.querySelector('.item-symbol app-equipment-icon')!;
    expect(icon.querySelector('img')?.getAttribute('src')).toBe('assets/items/doomsday.png');
    icon.querySelector('img')?.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(icon.querySelector('.icon-fallback')?.textContent).toContain('DO');

    doomsday.querySelector<HTMLButtonElement>('.item-details')?.click();
    fixture.detectChanges();

    const impact = compiled.querySelector('.impact-panel')!;
    expect(impact.textContent).toContain('Passive - Destruction');
    expect(impact.textContent).toContain('Receta');
    expect(impact.textContent).toContain('Bonificaciones de la tabla');
    expect(impact.querySelector('.detail-sources')).toBeNull();
  });

  it('switches to recipe components and links them to their finished equipment', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    compiled.querySelector<HTMLButtonElement>('.equipment-level-tabs button:nth-child(2)')?.click();
    fixture.detectChanges();

    expect(compiled.querySelectorAll('[data-testid^="item-card-"]').length).toBe(18);
    expect(compiled.querySelector('[data-testid="item-card-sunglow-striker"]')).toBeTruthy();
    const daggerIcon = compiled.querySelector('[data-testid="item-card-dagger"] app-equipment-icon img');
    expect(daggerIcon?.getAttribute('src')).toBe('assets/items/dagger.png');
    const basicIcon = compiled.querySelector('[data-testid="item-card-ironbrand"] .item-symbol app-equipment-icon')!;
    expect(basicIcon.querySelector('.icon-fallback')?.textContent).toContain('IR');
    compiled.querySelector<HTMLButtonElement>('[data-testid="item-card-ironbrand"] .item-details')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('.impact-panel')?.textContent).toContain('Azote Demoníaco');
    expect(compiled.querySelector('.impact-panel')?.textContent).toContain('atributos todavía no están verificados');
  });

  it('shows exact item effects, the recipe tree, and the planned advanced-details dialog', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    const impact = compiled.querySelector('.impact-panel')!;
    compiled.querySelector<HTMLButtonElement>('[data-testid="item-card-axe-of-torment"] .item-details')?.click();
    fixture.detectChanges();
    expect(impact.querySelector('[data-testid="object-effect-physicalAttack"]')?.textContent).toContain('+80 Ataque físico');
    expect(impact.querySelector('[data-testid="object-effect-cooldownReduction"]')?.textContent).toContain('+10% Reducción de enfriamiento');
    expect(impact.querySelector('[data-testid="object-effect-cooldownReduction"]')?.textContent).toContain('0% → 10%');
    expect(impact.querySelector('[data-testid="object-effect-maxHealth"]')?.textContent).toContain('+500 Vida máxima');
    expect(Array.from(impact.querySelectorAll('.object-effect')).map((effect) => effect.getAttribute('data-testid')))
      .toEqual(['object-effect-physicalAttack', 'object-effect-cooldownReduction', 'object-effect-maxHealth']);
    expect(impact.textContent).toContain('Eficaz contra objetivos con poca vida.');
    expect(impact.textContent).toContain('+80 Ataque físico, +10% Reducción de enfriamiento y +500 Vida máxima.');
    expect(impact.textContent).toContain('Pasiva: Cercenar');
    expect(impact.querySelectorAll('.recipe-node')).toHaveLength(2);
    expect(Array.from(impact.querySelector('.impact-content')?.children ?? []).map((column) => column.className))
      .toEqual(['recipe-column', 'impact-details']);
    expect(impact.querySelector('.recipe-column')?.textContent).toContain('Receta');
    compiled.querySelector<HTMLButtonElement>('.item-detail-button')?.click();
    fixture.detectChanges();

    expect(compiled.querySelector('.item-detail-modal')?.textContent).toContain('Análisis avanzado próximamente');
    compiled.querySelector<HTMLButtonElement>('.item-dialog-close')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('.item-detail-modal')).toBeNull();
  });

  it('calculates item effects for the expanded stat catalog', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    compiled.querySelector<HTMLButtonElement>('[data-testid="item-card-shadow-ripper"] .equip-button')?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(compiled.querySelector('[data-testid="item-effect-shadow-ripper-movementSpeed"]')?.textContent).toContain('+7,5% Velocidad de movimiento (+27,75u.)');
    expect(compiled.querySelector('[data-testid="progression-step"]')?.textContent).toContain('+27,75');
    expect(compiled.querySelectorAll('[data-testid^="item-effect-shadow-ripper-"]')).toHaveLength(4);
    compiled.querySelector<HTMLButtonElement>('[data-testid="item-card-shadow-ripper"] .item-details')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('[data-testid="object-effect-physicalAttack"]')?.textContent).toContain('+45 Ataque físico');
    expect(compiled.querySelector('[data-testid="object-effect-attackSpeed"]')?.textContent).toContain('+35% Velocidad de ataque');
    expect(compiled.querySelector('[data-testid="object-effect-criticalRate"]')?.textContent).toContain('+20% Probabilidad de crítico');
    expect(compiled.querySelector('[data-testid="object-effect-movementSpeed"]')?.textContent).toContain('= +27,75u.');
    expect(compiled.querySelector('[data-testid="object-effect-movementSpeed"]')?.textContent).toContain('397,75u.');
    expect(compiled.querySelector('.detail-passives')?.textContent).toContain('Golpe de Tormenta');
  });

  it('calculates the Twinblades bonuses and switches the interface language', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    compiled.querySelector<HTMLButtonElement>('.equipment-level-tabs button:nth-child(2)')?.click();
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('[data-testid="item-card-twinblades-of-destruction"] .item-details')?.click();
    fixture.detectChanges();

    expect(compiled.querySelector('.impact-panel')?.textContent).toContain('Espadas Gemelas de la Destrucción');
    expect(compiled.querySelector('[data-testid="object-effect-attackSpeed"]')?.textContent).toContain('+15% Velocidad de ataque');
    expect(compiled.querySelector('[data-testid="object-effect-movementSpeed"]')?.textContent).toContain('+7,5% Velocidad de movimiento');
    expect(compiled.querySelector('[data-testid="object-effect-movementSpeed"]')?.textContent).toContain('+27,75u.');

    compiled.querySelector<HTMLButtonElement>('.language-switch button:nth-child(2)')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('.impact-panel')?.textContent).toContain('Twinblades of Destruction');
    expect(compiled.querySelector('[data-testid="object-effect-attackSpeed"]')?.textContent).toContain('Attack Speed');
    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem('honor-of-kings.language')).toBe('en');
  });

  it('saves edited base stats in the hero catalog and recalculates the build', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    compiled.querySelector<HTMLButtonElement>('.hero-controls .text-button')?.click();
    fixture.detectChanges();
    const movementInput = compiled.querySelector<HTMLInputElement>('.base-editor-grid .base-input-row input');
    expect(movementInput).toBeTruthy();
    movementInput!.value = '400';
    movementInput!.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const savedCatalog = JSON.parse(localStorage.getItem('honor-of-kings.catalog.v3') ?? '{}');
    expect(savedCatalog.heroes[0].baseStats.movementSpeed).toBe(400);
    expect(compiled.querySelector('.base-editor-panel')).toBeTruthy();
  });
});
