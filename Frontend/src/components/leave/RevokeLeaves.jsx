import React, { useState } from "react";
import axios from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/",
  withCredentials: true,
});

const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

const errorText = (error) => error?.response?.data?.message || "Something went wrong";

export default function RevokeLeaves({ as }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [target, setTarget] = useState(null);
  const [reason, setReason] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["revocableLeaves", as],
    queryFn: async () => (await api.get(`leave-revoke/${as}`)).data.leaves,
    enabled: open,
  });

  const revoke = useMutation({
    mutationFn: async (body) => (await api.post(`leave-revoke/${as}`, body)).data,
    onSuccess: () => {
      setTarget(null);
      setReason("");
      queryClient.invalidateQueries();
    },
  });

  const rows = (data || []).filter((l) => (l.applicantName || "").toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="my-4 rounded-xl border border-purple-100 bg-white p-4">
      <button type="button" className="w-full text-left text-sm font-semibold text-[#6B1A4A]" onClick={() => setOpen(!open)}>
        {open ? "▾" : "▸"} Revoke approved leave
      </button>

      {open && (
        <div className="mt-3">
          <input
            className="mb-3 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
            placeholder="Search by name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {isLoading && <p className="text-sm text-gray-500">Loading…</p>}
          {error && <p className="text-sm text-red-600">{errorText(error)}</p>}
          {data && rows.length === 0 && <p className="text-sm text-gray-500">No approved leaves found</p>}

          <div className="max-h-96 overflow-y-auto">
            {rows.map((leave) => (
              <div key={leave._id} className="border-t border-gray-100 py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold">{leave.applicantName || "Unknown"}</span>
                    <span className="ml-2 uppercase text-gray-500">{leave.leaveType.replaceAll("_", " ")}</span>
                    <div className="text-gray-500">
                      {formatDate(leave.startDate)} – {formatDate(leave.endDate)} · {leave.days} day(s)
                    </div>
                  </div>
                  <button
                    type="button"
                    className="rounded-lg border border-red-200 px-3 py-1.5 text-red-600"
                    onClick={() => {
                      revoke.reset();
                      setReason("");
                      setTarget(leave._id);
                    }}
                  >
                    Revoke
                  </button>
                </div>

                {target === leave._id && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <input
                      className="min-w-0 flex-1 rounded-lg border border-gray-200 px-3 py-1.5"
                      placeholder="Reason for revoking"
                      maxLength={450}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                    <button
                      type="button"
                      className="rounded-lg bg-red-600 px-3 py-1.5 text-white disabled:opacity-50"
                      disabled={!reason.trim() || revoke.isPending}
                      onClick={() => revoke.mutate({ leaveId: leave._id, kind: leave.kind, reason })}
                    >
                      {revoke.isPending ? "Revoking…" : "Confirm"}
                    </button>
                    <button type="button" className="px-2 text-gray-500" onClick={() => setTarget(null)}>
                      Cancel
                    </button>
                    {revoke.isError && <p className="w-full text-red-600">{errorText(revoke.error)}</p>}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
