import { useEffect, useState } from "react";

const STAGES = ["NEW", "MQL", "SQL", "UNQUALIFIED"] as const;
type Stage = (typeof STAGES)[number];

interface Lead {
  id: string;
  firstName: string;
  lastName: string;
  leadScore: number;
  qualificationStage: Stage;
  email: string;
  leadSource: string;
  status: string;
  companyName?: string;
  phone?: string;
  assignedRepId?: string;
}

interface KanbanColumn {
  stage: Stage;
  leads: Lead[];
  meta: { page: number; limit: number; total: number };
}

interface KanbanResponse {
  columns: KanbanColumn[];
}

/** Returns a column map seeded with empty defaults, then overwritten by API data. */
function buildColumnMap(apiColumns: KanbanColumn[]): Map<Stage, KanbanColumn> {
  const map = new Map<Stage, KanbanColumn>(
    STAGES.map((stage) => [
      stage,
      { stage, leads: [], meta: { page: 1, limit: 25, total: 0 } },
    ])
  );
  apiColumns.forEach((col) => map.set(col.stage, col));
  return map;
}

export const LeadKanban = () => {
  const [columns, setColumns] = useState<KanbanColumn[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/leads/kanban")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load");
        return res.json() as Promise<KanbanResponse>;
      })
      .then((data) => {
        setColumns(data.columns);
        setLoading(false);
      })
      .catch((err: Error) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  if (loading) return <div role="status">Loading...</div>;
  if (error) return <div role="alert">{error}</div>;

  const columnMap = buildColumnMap(columns);

  return (
    <div style={{ display: "flex", gap: 16 }}>
      {STAGES.map((stage) => {
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        const col = columnMap.get(stage)!;
        return (
          <div key={stage} data-testid={`column-${stage}`}>
            <h2>{stage}</h2>
            {col.leads.length === 0 ? (
              <p>No leads</p>
            ) : (
              col.leads.map((lead) => (
                <div key={lead.id}>
                  <span>
                    {lead.firstName} {lead.lastName}
                  </span>
                  <span>{lead.leadScore}</span>
                  <span data-testid="drag-handle" aria-label="Drag handle">
                    ⠿
                  </span>
                </div>
              ))
            )}
          </div>
        );
      })}
    </div>
  );
};
