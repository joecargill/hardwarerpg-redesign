export interface ResourceLink {
  label: string;
  href: string;
  external?: boolean;
}

export const RESOURCE_LINKS: ResourceLink[] = [
  {
    label: "Terminal VTT",
    href: "https://terminal.hardwarerpg.com",
    external: true,
  },
];
