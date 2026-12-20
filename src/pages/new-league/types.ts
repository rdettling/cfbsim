export type CreationSection = 'program' | 'rules';
export const RULES_TABS = [
  { id: 'alignment', label: 'Alignment' },
  { id: 'games', label: 'Conference Games' },
  { id: 'postseason', label: 'Postseason' },
] as const;

export type RulesTab = typeof RULES_TABS[number]['id'];
export type AlignmentMode = 'historical' | 'custom';
export type CreationProgress = 'idle' | 'checking' | 'creating';

export const CREATION_SECTIONS: Array<{
  id: CreationSection;
  label: string;
}> = [
  { id: 'program', label: 'Program' },
  { id: 'rules', label: 'League Rules' },
];

export const canAccessCreationSection = (
  section: CreationSection,
  hasProgram: boolean,
) =>
  section === 'program' || (section === 'rules' && hasProgram);

export const getCreateActionLabel = (progress: CreationProgress, replacing: boolean) =>
  progress === 'checking'
    ? 'Checking setup…'
    : progress === 'creating'
      ? 'Creating dynasty…'
      : replacing ? 'Replace dynasty' : 'Create dynasty';
