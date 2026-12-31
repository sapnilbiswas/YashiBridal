"use client";

import React from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useAdminTheme } from "../providers/ThemeProvider";

export function OverviewTrendsChart({
  data,
}: {
  data: Array<{ date: string; views: number; enquiries: number }>;
}) {
  const { theme } = useAdminTheme();
  const isDark = theme === "dark";

  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-xs sm:text-sm text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-[#232936] rounded-lg">
        No product view or WhatsApp enquiry events recorded in this period yet.
      </div>
    );
  }

  const gridStroke = isDark ? "#232936" : "#E2E8F0";
  const tickColor = isDark ? "#94A3B8" : "#64748B";
  const viewsColor = isDark ? "#E2E8F0" : "#2C1810";
  const clicksColor = isDark ? "#C8A074" : "#A67C52";

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
          <XAxis dataKey="date" tick={{ fontSize: 11, fill: tickColor }} />
          <YAxis tick={{ fontSize: 11, fill: tickColor }} />
          <Tooltip
            contentStyle={{
              backgroundColor: isDark ? "#13161D" : "#FFFFFF",
              borderColor: gridStroke,
              borderRadius: "8px",
              fontSize: "12px",
              color: isDark ? "#F1F5F9" : "#0F172A",
            }}
          />
          <Area
            type="monotone"
            dataKey="views"
            name="Product Views"
            stroke={viewsColor}
            strokeWidth={2}
            fill={viewsColor}
            fillOpacity={0.12}
          />
          <Area
            type="monotone"
            dataKey="enquiries"
            name="WhatsApp Clicks"
            stroke={clicksColor}
            strokeWidth={2}
            fill={clicksColor}
            fillOpacity={0.22}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
