import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { intakeService, projectService } from '../services/leadService';
import { copyText } from '../utils/clipboard';

const INTAKE_URL = `${import.meta.env.VITE_API_URL || 'https://lms-be-9teh.onrender.com/api'}/intake`;

function CopyButton({ text, label = 'Copy' }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        if (await copyText(text)) {
          setDone(true);
          toast.success('Copied');
          setTimeout(() => setDone(false), 1500);
        } else {
          toast.error('Copy failed');
        }
      }}
      className="shrink-0 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
    >
      {done ? '✓ Copied' : label}
    </button>
  );
}

// Shown once, right after a key is created/rotated — it can never be seen again.
function KeyReveal({ apiKey, onClose }) {
  const curl = `curl -X POST ${INTAKE_URL} \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: ${apiKey}" \\
  -d '{"name":"Test Lead","phone":"+91 98765 43210","email":"t@test.com","message":"Interested"}'`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl">
        <h3 className="text-base font-semibold text-gray-900">Your API key</h3>
        <p className="mt-1 text-sm text-amber-700">
          Copy it now — for security it is <strong>shown only this once</strong> and cannot be
          recovered. If you lose it, rotate the key to get a new one.
        </p>
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 p-2.5">
          <code className="flex-1 break-all text-xs text-gray-800">{apiKey}</code>
          <CopyButton text={apiKey} />
        </div>

        <p className="mt-4 text-xs font-medium text-gray-500">Quick test (paste in a terminal):</p>
        <div className="mt-1 flex items-start gap-2 rounded-lg border border-gray-200 bg-gray-900 p-2.5">
          <pre className="flex-1 overflow-x-auto text-[11px] leading-relaxed text-gray-100">{curl}</pre>
          <CopyButton text={curl} />
        </div>

        <div className="mt-4 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

function CreateModal({ projects, onClose, onCreated }) {
  const [name, setName] = useState('');
  const [project, setProject] = useState('');
  const mut = useMutation({
    mutationFn: () => intakeService.createSource({ name, project: project || undefined }),
    onSuccess: (data) => {
      toast.success('Website added');
      onCreated(data.apiKey);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed to create'),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
        <h3 className="text-base font-semibold text-gray-900">Add a website</h3>
        <p className="mt-1 text-xs text-gray-500">
          Each website gets its own key. Leads from it are tagged + round-robin assigned to the
          chosen project's agents.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return toast.error('Give it a name');
            mut.mutate();
          }}
          className="mt-4 space-y-3"
        >
          <div>
            <label className="text-xs font-medium text-gray-600">Website name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Main Website, Diwali Landing Page"
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              autoFocus
            />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600">Route leads to project</label>
            <select
              value={project}
              onChange={(e) => setProject(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">— No project (unassigned) —</option>
              {projects?.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                  {p.developer ? ` (${p.developer})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100">
              Cancel
            </button>
            <button
              type="submit"
              disabled={mut.isPending}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {mut.isPending ? 'Creating…' : 'Create & show key'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function LeadIntake() {
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [revealKey, setRevealKey] = useState(null);

  const { data: sources = [], isLoading } = useQuery({
    queryKey: ['intake-sources'],
    queryFn: intakeService.listSources,
  });
  const { data: projects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: projectService.getAll,
  });

  const refetch = () => qc.invalidateQueries({ queryKey: ['intake-sources'] });

  const toggleActive = useMutation({
    mutationFn: ({ id, active }) => intakeService.updateSource(id, { active }),
    onSuccess: () => { refetch(); toast.success('Updated'); },
    onError: () => toast.error('Failed'),
  });
  const rotate = useMutation({
    mutationFn: (id) => intakeService.rotateKey(id),
    onSuccess: (data) => { refetch(); setRevealKey(data.apiKey); },
    onError: () => toast.error('Failed'),
  });
  const remove = useMutation({
    mutationFn: (id) => intakeService.remove(id),
    onSuccess: () => { refetch(); toast.success('Deleted'); },
    onError: () => toast.error('Failed'),
  });

  const netlifySnippet = `// netlify/functions/lead.js  — keeps your API key server-side
export default async (req) => {
  const body = await req.json();
  // optional: honeypot — bots fill hidden fields
  if (body._gotcha) return new Response('ok');

  const r = await fetch("${INTAKE_URL}", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.LMS_INTAKE_KEY,   // set in Netlify env vars
    },
    body: JSON.stringify({
      name: body.name,
      phone: body.phone,
      email: body.email,
      message: body.message,
    }),
  });
  return new Response(r.ok ? "ok" : "error", { status: r.ok ? 200 : 502 });
};`;

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Website Lead Intake</h1>
          <p className="text-sm text-gray-500">
            Connect any website's lead form to this CRM. Each site gets its own key; leads arrive
            tagged, auto-assigned, and with agent + admin notifications — just like Meta leads.
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="shrink-0 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          + Add website
        </button>
      </div>

      {/* Sources table */}
      <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">Website</th>
                <th className="px-4 py-2.5 font-medium">Project</th>
                <th className="px-4 py-2.5 font-medium">Key</th>
                <th className="px-4 py-2.5 font-medium">Leads</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">Loading…</td></tr>
              ) : sources.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">No websites connected yet.</td></tr>
              ) : (
                sources.map((s) => (
                  <tr key={s._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">{s.name}</td>
                    <td className="px-4 py-3 text-gray-600">{s.project?.name || <span className="text-gray-400">—</span>}</td>
                    <td className="px-4 py-3"><code className="text-xs text-gray-500">…{s.keyPreview}</code></td>
                    <td className="px-4 py-3 text-gray-600">{s.leadCount || 0}</td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => toggleActive.mutate({ id: s._id, active: !s.active })}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          s.active ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-500'
                        }`}
                      >
                        {s.active ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => rotate.mutate(s._id)}
                          className="rounded-md border border-gray-300 px-2 py-1 text-xs text-gray-700 hover:bg-gray-50"
                          title="Issue a new key (invalidates the old one)"
                        >
                          Rotate key
                        </button>
                        <button
                          onClick={() => { if (window.confirm(`Delete "${s.name}"? Its key will stop working.`)) remove.mutate(s._id); }}
                          className="rounded-md border border-red-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Integration guide */}
      <div className="rounded-xl border border-gray-200 bg-white p-5 space-y-4">
        <h2 className="text-base font-semibold text-gray-900">How to connect a website</h2>

        <div>
          <p className="text-sm font-medium text-gray-700">1. Your intake endpoint</p>
          <div className="mt-1 flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 p-2.5">
            <code className="flex-1 break-all text-xs text-gray-800">POST {INTAKE_URL}</code>
            <CopyButton text={INTAKE_URL} />
          </div>
          <p className="mt-1 text-xs text-gray-500">
            Send JSON with an <code className="text-gray-700">x-api-key</code> header. Body fields:
            <code className="text-gray-700"> name, phone</code> (required),
            <code className="text-gray-700"> email, message</code> (optional).
          </p>
        </div>

        <div>
          <p className="text-sm font-medium text-gray-700">2. Call it from a serverless function (keep the key secret)</p>
          <p className="mt-0.5 text-xs text-gray-500">
            On Netlify, add this function and set <code className="text-gray-700">LMS_INTAKE_KEY</code> in
            your site's environment variables. Point your form at <code className="text-gray-700">/.netlify/functions/lead</code>.
            Never put the key in client-side code.
          </p>
          <div className="mt-1.5 flex items-start gap-2 rounded-lg border border-gray-200 bg-gray-900 p-3">
            <pre className="flex-1 overflow-x-auto text-[11px] leading-relaxed text-gray-100">{netlifySnippet}</pre>
            <CopyButton text={netlifySnippet} />
          </div>
        </div>

        <p className="text-xs text-gray-400">
          Duplicate submissions (same phone + project) are tagged as a re-inquiry and notify the
          assigned agent — they don't create duplicate leads.
        </p>
      </div>

      {showCreate && (
        <CreateModal
          projects={projects}
          onClose={() => setShowCreate(false)}
          onCreated={(key) => { setShowCreate(false); refetch(); setRevealKey(key); }}
        />
      )}
      {revealKey && <KeyReveal apiKey={revealKey} onClose={() => setRevealKey(null)} />}
    </div>
  );
}
