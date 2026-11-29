"use client";

import LocalBusinessTemplate from "./LocalBusinessTemplate";
import {
  EditorialLayout,
  SereneLayout,
  TheaterLayout,
  RetailLayout,
  ProcessLayout,
} from "./layouts/LocalLayouts";
import {
  FolioLayout,
  EstateLayout,
  MentorLayout,
  MarqueeLayout,
  CauseLayout,
  LaunchLayout,
  AtelierLayout,
} from "./layouts/NicheLayouts";
import {
  FreshLayout,
  PitchLayout,
  PipeLayout,
  CounselLayout,
  ClimateLayout,
  GarageLayout,
  BuildLayout,
  StudioLayout,
} from "./layouts/TradeLayouts";
import { VERTICAL_LAYOUTS } from "./layouts/VerticalLayouts";
import { getLayoutStyle } from "@/lib/templates";

const LAYOUT_COMPONENTS = {
  bleed: LocalBusinessTemplate,
  editorial: EditorialLayout,
  serene: SereneLayout,
  theater: TheaterLayout,
  retail: RetailLayout,
  process: ProcessLayout,
  folio: FolioLayout,
  estate: EstateLayout,
  mentor: MentorLayout,
  marquee: MarqueeLayout,
  cause: CauseLayout,
  launch: LaunchLayout,
  atelier: AtelierLayout,
  fresh: FreshLayout,
  pitch: PitchLayout,
  pipe: PipeLayout,
  counsel: CounselLayout,
  climate: ClimateLayout,
  garage: GarageLayout,
  build: BuildLayout,
  studio: StudioLayout,
  ...VERTICAL_LAYOUTS,
};

/** Picks a distinct single-page layout from the site’s template. */
export default function SiteTemplate({ content, ...rest }) {
  const layoutStyle = getLayoutStyle(content?.template);
  const Layout = LAYOUT_COMPONENTS[layoutStyle] || LocalBusinessTemplate;
  return <Layout content={content} {...rest} />;
}

export { LAYOUT_COMPONENTS };
