import React from "react";
import { Composition } from "remotion";
import { CourseVideo } from "./CourseVideo";
import { ScenarioSchema, type Scenario } from "./scenario/schema";
import { computeTimeline, FPS } from "./scenario/timing";
import sample from "../courses/photosynthese/scenario.json";

const DIMENSIONS = { landscape: { width: 1920, height: 1080 }, portrait: { width: 1080, height: 1920 } };

type Props = { scenario: unknown };

/**
 * Une seule composition, entièrement pilotée par le scénario reçu en entrée :
 * durée, format (horizontal / vertical) et thème sont calculés à partir de lui.
 * Le scénario est validé par Zod avant tout rendu.
 */
export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="CourseVideo"
      component={({ scenario }: Props) => <CourseVideo scenario={scenario as Scenario} />}
      fps={FPS}
      width={1920}
      height={1080}
      durationInFrames={300}
      defaultProps={{ scenario: sample } as Props}
      calculateMetadata={async ({ props }) => {
        const scenario = ScenarioSchema.parse(props.scenario);
        const { totalFrames } = computeTimeline(scenario);
        return { durationInFrames: totalFrames, ...DIMENSIONS[scenario.meta.orientation], props: { scenario } };
      }}
    />
  </>
);
