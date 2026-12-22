export function createAnalysisService({ store, provider, logger }) {
  return {
    async analyzeFinding(finding, { user } = {}) {
      // PRD 16.8: User must explicitly consent before data is sent to Gemini free tier
      if (!user?.aiConsentGranted) {
        return store.findings.upsertAiAnalysis(finding.id, {
          provider: provider?.name || 'gemini',
          model: provider?.model || 'unconfigured',
          status: 'SKIPPED_NO_CONSENT',
          errorCode: 'AI_CONSENT_REQUIRED',
        });
      }

      if (!provider || !provider.isConfigured()) {
        return store.findings.upsertAiAnalysis(finding.id, {
          provider: provider?.name || 'gemini',
          model: provider?.model || 'unconfigured',
          status: 'UNAVAILABLE',
          errorCode: 'AI_NOT_CONFIGURED',
        });
      }

      try {
        const output = await provider.analyzeFinding(finding);
        // Save strictly to separate AiAnalysis table — NEVER mutate Finding or FindingEvidence!
        return store.findings.upsertAiAnalysis(finding.id, {
          provider: provider.name,
          model: provider.model,
          summary: output.summary,
          explanation: output.technical_explanation,
          impact: output.potential_impact,
          remediation: output.remediation,
          fixPrompt: output.fix_prompt,
          status: 'COMPLETED',
          errorCode: null,
        });
      } catch (err) {
        const errorCode = err?.code || err?.message || 'AI_FAILED';
        logger?.warn({ findingId: finding.id, errorCode }, 'Finding AI analysis failed; raw finding preserved');
        return store.findings.upsertAiAnalysis(finding.id, {
          provider: provider.name,
          model: provider.model,
          status: errorCode === 'AI_NOT_CONFIGURED' || errorCode === 'AI_RATE_LIMITED' ? 'UNAVAILABLE' : 'FAILED',
          errorCode: String(errorCode).slice(0, 64),
        });
      }
    },

    async analyzeScanFindings(findings, { user } = {}) {
      const results = [];
      for (const finding of findings) {
        results.push(await this.analyzeFinding(finding, { user }));
      }
      return results;
    },
  };
}
