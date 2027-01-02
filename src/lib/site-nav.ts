export interface ResourceLink {
  label: string;
  href: string;
  badge?: string;
  disabled?: boolean;
  external?: boolean;
}

export const RESOURCE_LINKS: ResourceLink[] = [
  {
    label: "Character Sheet",
    href: "https://joecargill.itch.io/hardware-rpg-character-sheet",
    external: true,
  },
  {
    label: "Terminal VTT",
    href: "https://terminal.hardwarerpg.com",
    badge: "Coming soon",
    disabled: true,
    external: true,
  },
];
