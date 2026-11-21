"use client";

import dynamic from "next/dynamic";
import type { QloraEvalDemoProps } from "@/components/demos/QloraEvalDemo";
import type { SanadChatDemoProps } from "@/components/demos/SanadChatDemo";
import { t } from "@/lib/i18n";

const loading = () => (
  <p className="grid h-[420px] place-items-center font-mono text-xs text-dim">{t.demo.loading}</p>
);

const IotDashboardDemo = dynamic(() => import("@/components/demos/IotDashboardDemo"), { loading });
const SanadChatDemo = dynamic(() => import("@/components/demos/SanadChatDemo"), { loading });
const QloraEvalDemo = dynamic(() => import("@/components/demos/QloraEvalDemo"), { loading });

type DemoProps = { name: string } & SanadChatDemoProps & QloraEvalDemoProps;

/**
 * Interactive demos (SPEC §6): browser-only components in components/demos/, each in its own
 * chunk, loaded only on a page that uses it. Case studies supply all scenario/metric data from MDX.
 */
export function Demo({ name, scenarios, defaultEndpoint, trainPts, evalPts, examples }: DemoProps) {
  let content: React.ReactNode = null;
  if (name === "iot-dashboard") {
    content = <IotDashboardDemo />;
  } else if (name === "sanad-chat") {
    content = <SanadChatDemo scenarios={scenarios} defaultEndpoint={defaultEndpoint} />;
  } else if (name === "qlora-eval") {
    content = <QloraEvalDemo trainPts={trainPts} evalPts={evalPts} examples={examples} />;
  }
  if (!content) return null;
  return <div className="not-prose demo card overflow-hidden">{content}</div>;
}
