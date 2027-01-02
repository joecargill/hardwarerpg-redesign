export interface ResourceLink {
  label: string;
  href: string;
  note?: string;
  external?: boolean;
}

export const RESOURCE_LINKS: ResourceLink[] = [
  {
    label: "Terminal VTT",
    href: "https://terminal.hardwarerpg.com",
    note: "(Work in progress)",
    external: true,
  },
];
