import React, { useMemo, useState } from 'react';
import { KnowledgeArticle, UserProfile } from '../types';
import {
  BookOpen,
  Search,
  Upload,
  FileText,
  LayoutGrid,
  List,
  Lock,
  Globe,
  Building2,
  CheckCircle2,
  X,
  ExternalLink,
} from 'lucide-react';
import { Badge, Button, Card, EmptyState, Input, Select } from './ui';
import { auth } from '../lib/firebase';

interface KnowledgeBaseViewProps {
  articles: KnowledgeArticle[];
  onIngestArticle: (article: KnowledgeArticle) => void;
  onOpenIncident: (id: string) => void;
  currentUser?: UserProfile | null;
}

export const KnowledgeBaseView: React.FC<KnowledgeBaseViewProps> = ({
  articles,
  onIngestArticle,
  onOpenIncident,
  currentUser,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'CARDS' | 'TABLE'>('CARDS');
  const [previewArticle, setPreviewArticle] = useState<KnowledgeArticle | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  // Upload form state
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState<KnowledgeArticle['category']>('RUNBOOK_GUIDE');
  const [uploadTags, setUploadTags] = useState('');
  const [uploadVisibility, setUploadVisibility] = useState<'ORG' | 'RESTRICTED' | 'PUBLIC'>('ORG');
  const [uploadContent, setUploadContent] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const canUpload = !currentUser || currentUser.role !== 'VIEWER';

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((art) => {
      const matchesCat = selectedCategory === 'ALL' || art.category === selectedCategory;
      const matchesSearch =
        !q ||
        art.title.toLowerCase().includes(q) ||
        art.snippet.toLowerCase().includes(q) ||
        art.tags.some((t) => t.toLowerCase().includes(q));
      return matchesCat && matchesSearch;
    });
  }, [articles, searchQuery, selectedCategory]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);

    const maxBytes = 5 * 1024 * 1024; // 5MB text/markdown/json limit
    if (file.size > maxBytes) {
      setUploadError('File exceeds 5MB ingestion limit.');
      return;
    }

    const allowedExt = ['.md', '.txt', '.json', '.log', '.yaml', '.yml'];
    const lowerName = file.name.toLowerCase();
    if (!allowedExt.some((ext) => lowerName.endsWith(ext))) {
      setUploadError('Supported formats: .md, .txt, .json, .log, .yaml');
      return;
    }

    const text = await file.text();
    if (!uploadTitle) setUploadTitle(file.name.replace(/\.[^/.]+$/, ''));
    setUploadContent(text.slice(0, 50000));
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    if (uploadTitle.trim().length < 4) {
      setUploadError('Title must be at least 4 characters.');
      return;
    }
    if (uploadContent.trim().length < 20) {
      setUploadError('Document content must be at least 20 characters.');
      return;
    }

    setIsUploading(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (idToken) {
        const res = await fetch('/api/knowledge/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            title: uploadTitle.trim(),
            category: uploadCategory,
            tags: uploadTags
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean),
            visibility: uploadVisibility,
            content: uploadContent.trim(),
          }),
        });
        if (res.ok) {
          const data = await res.json();
          onIngestArticle(data.article);
          setIsUploadOpen(false);
          setUploadTitle('');
          setUploadContent('');
          setUploadTags('');
          return;
        }
      }

      // Local fallback ingestion
      const newArticle: KnowledgeArticle = {
        id: `kb-${Date.now().toString().slice(-4)}`,
        title: uploadTitle.trim(),
        category: uploadCategory,
        tags: uploadTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        snippet: uploadContent.trim().slice(0, 180) + '...',
        fullContent: uploadContent.trim(),
        author: currentUser?.name || 'SRE Operator',
        updatedAt: new Date().toISOString().slice(0, 10),
        relatedIncidents: [],
        documentType: 'MARKDOWN',
        processingStatus: 'INDEXED',
        visibility: uploadVisibility,
        embeddingCount: Math.max(1, Math.ceil(uploadContent.length / 400)),
      };
      onIngestArticle(newArticle);
      setIsUploadOpen(false);
      setUploadTitle('');
      setUploadContent('');
      setUploadTags('');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--cm-text-primary)] flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#38BDF8]" />
            Knowledge Base & Runbook Library
          </h1>
          <p className="text-xs text-[var(--cm-text-secondary)] mt-0.5">
            {articles.length} indexed engineering documents powering RAG citations and Copilot synthesis.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center p-1 rounded-lg bg-[var(--cm-bg-card)] border border-[var(--cm-border)]">
            <button
              onClick={() => setViewMode('CARDS')}
              className={`p-1.5 rounded cursor-pointer ${
                viewMode === 'CARDS' ? 'bg-[#6366F1] text-white' : 'text-[var(--cm-text-muted)]'
              }`}
              aria-label="Card view"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode('TABLE')}
              className={`p-1.5 rounded cursor-pointer ${
                viewMode === 'TABLE' ? 'bg-[#6366F1] text-white' : 'text-[var(--cm-text-muted)]'
              }`}
              aria-label="Table view"
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>

          <Button
            variant="primary"
            size="sm"
            disabled={!canUpload}
            onClick={() => setIsUploadOpen(true)}
            data-tour="kb-ingest"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Ingest Document</span>
          </Button>
        </div>
      </div>

      {/* Search & Category Filter */}
      <Card className="p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1" data-tour="kb-search">
          <Search className="w-3.5 h-3.5 text-[var(--cm-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Semantic & keyword search across runbooks, SOPs, post-mortems..."
            className="pl-9"
          />
        </div>
        <Select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          aria-label="Filter category"
        >
          <option value="ALL">All Categories</option>
          <option value="ARCHITECTURAL">Architectural</option>
          <option value="RUNBOOK_GUIDE">Runbook Guide</option>
          <option value="POST_MORTEM">Post-Mortem</option>
          <option value="INCIDENT_SOP">Incident SOP</option>
          <option value="REPLICATION">Replication</option>
        </Select>
      </Card>

      {/* Document Library */}
      {filteredArticles.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-5 h-5" />}
          title="No knowledge documents found"
          description="Try a different search query or ingest a new runbook or post-mortem document."
        />
      ) : viewMode === 'CARDS' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredArticles.map((art) => (
            <Card
              key={art.id}
              className="p-5 flex flex-col justify-between gap-4 hover:border-[#6366F1]/50 transition-colors"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="primary">{art.category}</Badge>
                  <Badge variant={art.processingStatus === 'FAILED' ? 'danger' : 'success'}>
                    <CheckCircle2 className="w-3 h-3" />
                    {art.processingStatus || 'INDEXED'}
                  </Badge>
                </div>

                <button
                  onClick={() => setPreviewArticle(art)}
                  className="text-left text-sm font-bold text-[var(--cm-text-primary)] hover:text-[#818CF8] transition-colors cursor-pointer"
                >
                  {art.title}
                </button>

                <p className="text-xs text-[var(--cm-text-secondary)] line-clamp-3 leading-relaxed">
                  {art.snippet}
                </p>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {art.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 rounded bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] text-[10px] font-mono text-[var(--cm-text-muted)]"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--cm-border)] flex items-center justify-between text-[11px] text-[var(--cm-text-muted)] font-mono">
                <span className="flex items-center gap-1">
                  {art.visibility === 'RESTRICTED' ? (
                    <Lock className="w-3 h-3 text-[#F59E0B]" />
                  ) : art.visibility === 'PUBLIC' ? (
                    <Globe className="w-3 h-3 text-[#38BDF8]" />
                  ) : (
                    <Building2 className="w-3 h-3 text-[#6366F1]" />
                  )}
                  {art.visibility || 'ORG'}
                </span>
                <button
                  onClick={() => setPreviewArticle(art)}
                  className="text-[#818CF8] hover:underline cursor-pointer"
                >
                  Preview →
                </button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--cm-border)] bg-[var(--cm-bg-secondary)] text-[11px] font-mono uppercase text-[var(--cm-text-muted)]">
                <th className="py-3 px-4">Title</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Permissions</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Updated</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--cm-border)]">
              {filteredArticles.map((art) => (
                <tr key={art.id} className="hover:bg-[var(--cm-bg-elevated)]/60">
                  <td className="py-3 px-4 font-semibold text-[var(--cm-text-primary)]">
                    {art.title}
                  </td>
                  <td className="py-3 px-4">
                    <Badge variant="primary">{art.category}</Badge>
                  </td>
                  <td className="py-3 px-4 font-mono text-[var(--cm-text-secondary)]">
                    {art.visibility || 'ORG'}
                  </td>
                  <td className="py-3 px-4">
                    <Badge variant="success">{art.processingStatus || 'INDEXED'}</Badge>
                  </td>
                  <td className="py-3 px-4 font-mono text-[var(--cm-text-muted)]">
                    {art.updatedAt}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <Button variant="ghost" size="sm" onClick={() => setPreviewArticle(art)}>
                      Open
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Document Preview Modal */}
      {previewArticle && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <Card elevated className="max-w-2xl w-full p-6 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--cm-border)] pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant="primary">{previewArticle.category}</Badge>
                  <Badge variant="success">{previewArticle.processingStatus || 'INDEXED'}</Badge>
                </div>
                <h3 className="text-lg font-bold text-[var(--cm-text-primary)] mt-1.5">
                  {previewArticle.title}
                </h3>
                <p className="text-[11px] font-mono text-[var(--cm-text-muted)]">
                  Author: {previewArticle.author} · Updated: {previewArticle.updatedAt}
                </p>
              </div>
              <button
                onClick={() => setPreviewArticle(null)}
                className="p-1 text-[var(--cm-text-muted)] hover:text-[var(--cm-text-primary)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <pre className="whitespace-pre-wrap font-sans text-xs text-[var(--cm-text-secondary)] leading-relaxed bg-[var(--cm-bg-secondary)] p-4 rounded-xl border border-[var(--cm-border)]">
              {previewArticle.fullContent}
            </pre>

            {previewArticle.relatedIncidents.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap pt-2">
                <span className="text-xs text-[var(--cm-text-muted)]">Linked Incidents:</span>
                {previewArticle.relatedIncidents.map((incId) => (
                  <Button
                    key={incId}
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setPreviewArticle(null);
                      onOpenIncident(incId);
                    }}
                  >
                    <span>{incId}</span>
                    <ExternalLink className="w-3 h-3" />
                  </Button>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Upload Dialog */}
      {isUploadOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <Card elevated className="max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--cm-border)] pb-3">
              <h3 className="text-base font-bold text-[var(--cm-text-primary)]">
                Ingest Knowledge Document
              </h3>
              <button
                onClick={() => setIsUploadOpen(false)}
                className="text-[var(--cm-text-muted)] hover:text-[var(--cm-text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-[var(--cm-text-secondary)] mb-1">
                  Upload File (.md, .txt, .json, .log, .yaml — max 5MB)
                </label>
                <input
                  type="file"
                  accept=".md,.txt,.json,.log,.yaml,.yml"
                  onChange={handleFileChange}
                  className="w-full text-xs text-[var(--cm-text-secondary)] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#6366F1]/20 file:text-[#818CF8] file:font-semibold"
                />
              </div>

              <div>
                <label className="block text-[var(--cm-text-secondary)] mb-1">Title</label>
                <Input
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="e.g. Redis Cluster Failover Runbook"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--cm-text-secondary)] mb-1">Category</label>
                  <Select
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value as any)}
                    className="w-full"
                  >
                    <option value="RUNBOOK_GUIDE">Runbook Guide</option>
                    <option value="ARCHITECTURAL">Architectural</option>
                    <option value="POST_MORTEM">Post-Mortem</option>
                    <option value="INCIDENT_SOP">Incident SOP</option>
                  </Select>
                </div>
                <div>
                  <label className="block text-[var(--cm-text-secondary)] mb-1">Permissions</label>
                  <Select
                    value={uploadVisibility}
                    onChange={(e) => setUploadVisibility(e.target.value as any)}
                    className="w-full"
                  >
                    <option value="ORG">Organization Only</option>
                    <option value="RESTRICTED">Restricted (Admin/Mgr)</option>
                    <option value="PUBLIC">Workspace Public</option>
                  </Select>
                </div>
              </div>

              <div>
                <label className="block text-[var(--cm-text-secondary)] mb-1">
                  Tags (comma-separated)
                </label>
                <Input
                  value={uploadTags}
                  onChange={(e) => setUploadTags(e.target.value)}
                  placeholder="Redis, Kubernetes, Failover"
                />
              </div>

              <div>
                <label className="block text-[var(--cm-text-secondary)] mb-1">Content</label>
                <textarea
                  rows={5}
                  value={uploadContent}
                  onChange={(e) => setUploadContent(e.target.value)}
                  placeholder="Paste markdown, runbook commands, or post-mortem notes..."
                  className="w-full rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] p-3 text-xs text-[var(--cm-text-primary)] focus:outline-none focus:border-[#6366F1]"
                  required
                />
              </div>

              {uploadError && (
                <div className="p-2.5 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/30 text-[#F87171]">
                  {uploadError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" size="sm" type="button" onClick={() => setIsUploadOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit" loading={isUploading}>
                  Ingest & Index
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
};
