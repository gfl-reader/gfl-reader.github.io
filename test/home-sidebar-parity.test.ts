import fs from 'node:fs';
import { describe, expect, test } from 'vitest';

import {
  HOME_SKIN_CARDS, HOME_TABS, homeChapterLabel, homeLibraryChapters, homeMenu,
  homeSkinLabel, homeTabLabel,
} from '../src/story/homeCatalog';
import { navigation } from '../src/story/navigation';
import { readingEntryLabel } from '../src/story/display';

const read = (path: string) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const orderView = read('../src/components/simulator/ReadingOrderView.vue');
const storyList = read('../src/components/simulator/StoryList.vue');

describe('sidebar mirrors the home tabs', () => {
  test('the home page and story drawer share the same tab list and cards', () => {
    expect(orderView).toContain('const TABS = HOME_TABS;');
    expect(orderView).toContain('return homeLibraryChapters(activeTab.value);');
    expect(orderView).toContain('return HOME_SKIN_CARDS;');
    expect(storyList).toContain("homeMenu(props.section ?? 'all')");
    expect(storyList).not.toContain('chapterPresets');
  });

  test('each home tab produces one drawer group labelled like the home tab', () => {
    expect(HOME_TABS.map((tab) => tab.key)).toEqual([
      'reading', 'main', 'event', 'colab', 'upgrading', 'bonding',
      'anniversary3', 'anniversary4', 'anniversary5', 'anniversary',
      'help', 'skin',
    ]);
    HOME_TABS.forEach((tab) => {
      const menu = homeMenu(tab.key);
      expect(menu).toHaveLength(1);
      expect(menu[0].type).toBe('group');
      expect(menu[0].label).toBe(tab.label);
      expect(menu[0].label).toBe(homeTabLabel(tab.key));
    });
  });

  test('reading order lists exactly the reading-order cards, not chapter stories', () => {
    const menu = homeMenu('reading')[0];
    const sagas = menu.children ?? [];
    expect(sagas.flatMap((saga) => saga.children ?? []).length)
      .toBe(navigation.readingOrder.length);
    sagas.forEach((saga) => {
      const entries = navigation.readingOrder.filter((entry) => entry.saga === saga.label);
      expect(entries.length).toBeGreaterThan(0);
      expect(saga.children).toEqual(entries.map((entry) => ({
        key: `reading|${entry.index}`,
        label: readingEntryLabel(entry),
        progressKeys: entry.keys,
        disabled: entry.chapters.length === 0,
      })));
    });
  });

  test('library tabs list one drawer leaf per home chapter card', () => {
    HOME_TABS.forEach((tab) => {
      const section = tab.key;
      if (section === 'reading' || section === 'skin') {
        return;
      }
      const chapters = homeLibraryChapters(section);
      if (section === 'upgrading') {
        expect([...chapters]).toHaveLength(navigation.chapters[section].length);
        expect(new Set(chapters)).toEqual(new Set(navigation.chapters[section]));
      } else {
        expect(chapters).toBe(navigation.chapters[section]);
      }
      const leaves = homeMenu(section)[0].children ?? [];
      expect(leaves).toHaveLength(chapters.length);
      leaves.forEach((leaf, index) => {
        const chapter = chapters[index];
        expect(leaf.key).toBe(`home-chapter|${section}|${index}`);
        expect(leaf.label).toBe(homeChapterLabel(chapter, section));
        expect(leaf.progressKeys).toEqual(navigation.chapterKeys(chapter));
        expect(leaf.children).toBeUndefined();
      });
      expect(new Set(leaves.map((leaf) => leaf.key)).size).toBe(leaves.length);
    });
  });

  test('Neural Upgrade keeps the home tab alphabetical order', () => {
    const names = homeLibraryChapters('upgrading').map((chapter) => chapter.name);
    expect(names).toEqual([...names].sort((left, right) => (
      left.localeCompare(right, 'en', { sensitivity: 'base', numeric: true })
    )));
    const labels = homeMenu('upgrading')[0].children?.map((leaf) => leaf.label) ?? [];
    expect(labels[0]).toBe('Neural Upgrade - AK-12 MOD');
    expect(labels[labels.length - 1]).toBe('Neural Upgrade - Zas M21 MOD');
  });

  test('Skins lists the same individual skin cards as the home tab, not character groups', () => {
    const leaves = homeMenu('skin')[0].children ?? [];
    expect(leaves).toHaveLength(HOME_SKIN_CARDS.length);
    expect(HOME_SKIN_CARDS.every((skin) => (
      navigation.getEntry(skin.key)?.chapterType === 'skin'
    ))).toBe(true);
    leaves.forEach((leaf, index) => {
      const skin = HOME_SKIN_CARDS[index];
      expect(leaf.key).toBe(skin.key);
      expect(leaf.label).toBe(homeSkinLabel(skin));
      expect(leaf.progressKeys).toEqual([skin.key]);
      expect(leaf.children).toBeUndefined();
    });
    expect(leaves.length).toBeGreaterThan(0);
    expect(leaves.some((leaf) => leaf.label === 'Colt Revolver - Wish Upon A Star')).toBe(true);
    expect(leaves.some((leaf) => leaf.label === 'Colt Revolver')).toBe(false);
  });

  test('no drawer tab exposes story parts or stage-selection entries missing from home', () => {
    const allLabels = HOME_TABS.flatMap((tab) => (
      homeMenu(tab.key)[0].children?.flatMap((item) => (
        item.children ? item.children.map((child) => child.label) : [item.label]
      )) ?? []
    ));
    expect(allLabels).not.toContain('Stage selection');
    expect(allLabels).not.toContain('Part 1');
    expect(allLabels).not.toContain('Spoiled Staccato');
    const allMenu = homeMenu('all');
    expect(allMenu.map((group) => group.label)).toEqual(HOME_TABS.map((tab) => tab.label));
  });

  test('sidebar and home titlebar share the search bar', () => {
    expect(storyList).toContain("import StorySearch from './StorySearch.vue';");
    expect(storyList).toContain('<story-search v-model="filter" @select="selectSearchResult" />');
    expect(orderView).toContain("import StorySearch from './StorySearch.vue';");
    expect(orderView).toContain('<story-search v-model="homeSearch" compact @select="openSearchResult" />');
  });
});
