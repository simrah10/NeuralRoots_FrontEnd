/**
 * Clearly labelled demonstration content for future Google Gemini API integration.
 * This does NOT claim to be a live AI connection or generate fake real-time responses.
 */

export function getGeminiDemoContent({ crop, bestMarket, runnerUpMarket, decision, quantityQuintals }) {
  const diffNet = Math.round(bestMarket.netProceeds - (runnerUpMarket?.netProceeds ?? 0));
  const isWait = decision.action === 'wait';

  return {
    summary: `Demonstration Preview: For ${quantityQuintals.toFixed(1)} quintals of ${crop.name}, ${bestMarket.name} leads with an estimated take-home amount roughly ₹${diffNet.toLocaleString('en-IN')} higher than ${runnerUpMarket?.name || 'the next option'} after transport, loading, and mandi fees.`,
    recommendationReason: isWait
      ? `Based on the sample ${crop.trendDirection} trend and your storage setup, holding for up to ${decision.recommendedDays} days could add modest net earnings. Re-check real mandi rates before finalizing.`
      : `Because ${crop.name.toLowerCase()} storage loss or price risk outweighs the expected sample price gain, selling promptly at ${bestMarket.name} looks safer for protecting your net income.`,
    trendNote: `Sample historical pattern shows a ${crop.trend7DayPct >= 0 ? '+' : ''}${crop.trend7DayPct}% 7-day movement. In production, Gemini will summarize live price history, arrivals, and seasonal weather reports in simple language.`,
    waitingRisk:
      crop.category === 'Vegetable'
        ? 'Perishable produce loses freshness quickly. Delays can cause weight loss, bruising deductions, and sudden price swings.'
        : 'Grains hold better, but holding still carries storage charges, moisture risk, and the chance of fresh market arrivals softening prices.',
    sampleQuestions: [
      {
        id: 'q1',
        question: `Why not sell at the closest market?`,
        answer:
          'Demo Preview: While the closest mandi lowers transport expense, its sample selling price is lower. Net proceeds already subtract travel, loading, and mandi fee differences—so the ranked top market still leaves more estimated money in hand.',
      },
      {
        id: 'q2',
        question: `What if fuel or transport costs increase?`,
        answer:
          'Demo Preview: Higher transport rates hurt distant markets the most. Use the What-If Simulator to increase transport cost and see whether a closer cooperative or local mandi becomes the better choice.',
      },
      {
        id: 'q3',
        question: `Can I trust the estimated future price?`,
        answer:
          'Demo Preview: No future agricultural price is guaranteed. Always treat trend projections as estimates and confirm live rates with local mandi boards before moving your produce.',
      },
    ],
  };
}
