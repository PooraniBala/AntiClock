import React, { useState } from "react";

interface Props {
  leadId: string;
  onSuccess: () => void;
  onClose: () => void;
}

export const ConvertLeadModal = ({ leadId, onSuccess, onClose }: Props) => {
  const [opportunityId, setOpportunityId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const body: Record<string, string> = {};
      if (opportunityId.trim()) body.opportunityId = opportunityId.trim();
      const res = await fetch(`/api/v1/leads/${leadId}/convert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        throw new Error(data.message ?? "Conversion failed");
      }
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Conversion failed");
      setSubmitting(false);
    }
  };

  return (
    <div role="dialog" aria-labelledby="convert-modal-title">
      <h2 id="convert-modal-title">Convert Lead</h2>
      <form onSubmit={handleSubmit}>
        <label htmlFor="opportunityId">Opportunity ID</label>
        <input
          id="opportunityId"
          value={opportunityId}
          onChange={(e) => setOpportunityId(e.target.value)}
        />
        {error && <div role="alert">{error}</div>}
        <button type="button" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" disabled={submitting}>
          {submitting ? "Converting..." : "Convert"}
        </button>
      </form>
    </div>
  );
};
