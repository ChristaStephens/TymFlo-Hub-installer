import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import SEO from "@/components/SEO";
import {
  Upload,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Search,
  X,
  FileText,
  RefreshCw,
  Loader2,
} from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.mjs",
  import.meta.url
).toString();

interface RecentFile {
  name: string;
  size: string;
  openedAt: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diff = (now.getTime() - d.getTime()) / 1000;
  if (diff < 60) return "Just now";
  if (diff < 3600) return Math.floor(diff / 60) + "m ago";
  if (diff < 86400) return Math.floor(diff / 3600) + "h ago";
  return d.toLocaleDateString();
}

export default function PDFViewer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [scale, setScale] = useState(1.2);
  const [rotation, setRotation] = useState(0);
  const [fileName, setFileName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [recentFiles, setRecentFiles] = useState<RecentFile[]>([]);
  const [pageInput, setPageInput] = useState("1");

  useEffect(() => {
    try {
      const stored = localStorage.getItem("tymflo-recent-pdfs");
      if (stored) setRecentFiles(JSON.parse(stored));
    } catch {}
  }, []);

  const addRecentFile = useCallback((name: string, size: string) => {
    setRecentFiles((prev) => {
      const filtered = prev.filter((f) => f.name !== name);
      const updated = [
        { name, size, openedAt: new Date().toISOString() },
        ...filtered,
      ].slice(0, 8);
      localStorage.setItem("tymflo-recent-pdfs", JSON.stringify(updated));
      return updated;
    });
  }, []);

  const renderPage = useCallback(
    async (doc: pdfjsLib.PDFDocumentProxy, pageNum: number, sc: number, rot: number) => {
      if (!canvasRef.current) return;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }

      try {
        const page = await doc.getPage(pageNum);
        const viewport = page.getViewport({ scale: sc, rotation: rot });
        canvas.width = viewport.width;
        canvas.height = viewport.height;

        const renderTask = page.render({ canvasContext: ctx, viewport });
        renderTaskRef.current = renderTask;
        await renderTask.promise;
        renderTaskRef.current = null;
      } catch (err: any) {
        if (err?.name !== "RenderingCancelledException") {
          console.error("Render error", err);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (pdfDoc) {
      renderPage(pdfDoc, currentPage, scale, rotation);
      setPageInput(String(currentPage));
    }
  }, [pdfDoc, currentPage, scale, rotation, renderPage]);

  const loadPDF = useCallback(
    async (file: File) => {
      setIsLoading(true);
      setError("");
      setPdfDoc(null);
      setCurrentPage(1);
      setRotation(0);

      try {
        const arrayBuffer = await file.arrayBuffer();
        const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        setPdfDoc(doc);
        setTotalPages(doc.numPages);
        setFileName(file.name);
        addRecentFile(file.name, formatFileSize(file.size));
      } catch (err: any) {
        setError(
          err?.message?.includes("Invalid PDF")
            ? "This file doesn't appear to be a valid PDF."
            : "Unable to open this PDF. It may be corrupted or password-protected."
        );
      } finally {
        setIsLoading(false);
      }
    },
    [addRecentFile]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) loadPDF(file);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type === "application/pdf") loadPDF(file);
  };

  const handleDragOver = (e: React.DragEvent) => e.preventDefault();

  const goToPage = (page: number) => {
    const p = Math.max(1, Math.min(page, totalPages));
    setCurrentPage(p);
  };

  const handlePageInputBlur = () => {
    const p = parseInt(pageInput, 10);
    if (!isNaN(p)) goToPage(p);
    else setPageInput(String(currentPage));
  };

  const zoomIn = () => setScale((s) => Math.min(s + 0.25, 4));
  const zoomOut = () => setScale((s) => Math.max(s - 0.25, 0.5));
  const resetZoom = () => setScale(1.2);
  const rotate = () => setRotation((r) => (r + 90) % 360);

  const clearPDF = () => {
    setPdfDoc(null);
    setFileName("");
    setError("");
    setCurrentPage(1);
    setTotalPages(0);
    setScale(1.2);
    setRotation(0);
  };

  return (
    <>
      <SEO
        title="PDF Viewer - Open & View Local PDF Files | TymFlo Hub"
        description="Open and view any PDF file directly in your browser. No upload required — your file stays on your device."
      />

      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center">
              <FileText className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">PDF Viewer</h1>
              <p className="text-sm text-muted-foreground">
                Open any PDF from your computer — stays local, no upload needed
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Sidebar */}
          <div className="lg:col-span-1 flex flex-col gap-4">
            {/* Open button */}
            <Button
              className="w-full"
              onClick={() => fileInputRef.current?.click()}
              data-testid="button-open-pdf"
            >
              <Upload className="w-4 h-4 mr-2" />
              Open PDF
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={handleFileChange}
              data-testid="input-pdf-file"
            />

            {/* File info */}
            {fileName && (
              <Card className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground truncate" data-testid="text-filename">
                      {fileName}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {totalPages} page{totalPages !== 1 ? "s" : ""}
                    </p>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={clearPDF}
                    className="shrink-0"
                    data-testid="button-clear-pdf"
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
              </Card>
            )}

            {/* Navigation */}
            {pdfDoc && (
              <Card className="p-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                  Navigation
                </p>
                <div className="flex items-center gap-1 mb-3">
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => goToPage(currentPage - 1)}
                    disabled={currentPage <= 1}
                    data-testid="button-prev-page"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <div className="flex items-center gap-1 flex-1">
                    <Input
                      value={pageInput}
                      onChange={(e) => setPageInput(e.target.value)}
                      onBlur={handlePageInputBlur}
                      onKeyDown={(e) => e.key === "Enter" && handlePageInputBlur()}
                      className="text-center text-sm h-9"
                      data-testid="input-page-number"
                    />
                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                      / {totalPages}
                    </span>
                  </div>
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => goToPage(currentPage + 1)}
                    disabled={currentPage >= totalPages}
                    data-testid="button-next-page"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </Card>
            )}

            {/* Zoom & Rotate */}
            {pdfDoc && (
              <Card className="p-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                  View
                </p>
                <div className="flex items-center gap-1 mb-2">
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={zoomOut}
                    disabled={scale <= 0.5}
                    data-testid="button-zoom-out"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    className="flex-1 text-xs"
                    onClick={resetZoom}
                    data-testid="button-reset-zoom"
                  >
                    <RefreshCw className="w-3 h-3 mr-1" />
                    {Math.round(scale * 100)}%
                  </Button>
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={zoomIn}
                    disabled={scale >= 4}
                    data-testid="button-zoom-in"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </Button>
                </div>
                <Button
                  variant="outline"
                  className="w-full text-xs"
                  onClick={rotate}
                  data-testid="button-rotate"
                >
                  <RotateCw className="w-3 h-3 mr-1" />
                  Rotate View
                </Button>
              </Card>
            )}

            {/* Search */}
            {pdfDoc && (
              <Card className="p-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                  Search
                </p>
                <div className="flex gap-1">
                  <Input
                    placeholder="Find text..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="text-sm"
                    data-testid="input-search"
                  />
                  <Button
                    size="icon"
                    variant="outline"
                    data-testid="button-search"
                  >
                    <Search className="w-4 h-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Use Ctrl+F in the viewer for full search support.
                </p>
              </Card>
            )}

            {/* Recent Files */}
            {recentFiles.length > 0 && (
              <Card className="p-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                  Recent Files
                </p>
                <div className="flex flex-col gap-2">
                  {recentFiles.map((f, i) => (
                    <div
                      key={i}
                      className="flex flex-col gap-0.5 py-1.5 border-b last:border-0 border-border"
                      data-testid={`item-recent-file-${i}`}
                    >
                      <p className="text-xs font-medium text-foreground truncate">
                        {f.name}
                      </p>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="text-xs">
                          {f.size}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {formatTime(f.openedAt)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>

          {/* Viewer Area */}
          <div className="lg:col-span-3">
            {!pdfDoc && !isLoading && !error && (
              <div
                className="border-2 border-dashed border-border rounded-md flex flex-col items-center justify-center min-h-[520px] cursor-pointer hover-elevate transition-colors"
                onClick={() => fileInputRef.current?.click()}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                data-testid="dropzone-pdf"
              >
                <div className="w-16 h-16 rounded-md bg-primary/10 flex items-center justify-center mb-4">
                  <FileText className="w-8 h-8 text-primary" />
                </div>
                <h2 className="text-lg font-semibold text-foreground mb-1">
                  Open a PDF to get started
                </h2>
                <p className="text-sm text-muted-foreground mb-4 text-center max-w-xs">
                  Click to browse, or drag and drop a PDF file here. Your file
                  never leaves your device.
                </p>
                <Button data-testid="button-open-pdf-dropzone">
                  <Upload className="w-4 h-4 mr-2" />
                  Browse Files
                </Button>
              </div>
            )}

            {isLoading && (
              <div className="flex flex-col items-center justify-center min-h-[520px]">
                <Loader2 className="w-10 h-10 animate-spin text-primary mb-3" />
                <p className="text-sm text-muted-foreground">Loading PDF...</p>
              </div>
            )}

            {error && (
              <div className="flex flex-col items-center justify-center min-h-[520px] gap-4">
                <div className="w-14 h-14 rounded-md bg-destructive/10 flex items-center justify-center">
                  <FileText className="w-7 h-7 text-destructive" />
                </div>
                <div className="text-center">
                  <p className="font-semibold text-foreground mb-1" data-testid="text-error">
                    Could not open PDF
                  </p>
                  <p className="text-sm text-muted-foreground max-w-sm">{error}</p>
                </div>
                <Button
                  onClick={() => {
                    setError("");
                    fileInputRef.current?.click();
                  }}
                  data-testid="button-try-again"
                >
                  Try Another File
                </Button>
              </div>
            )}

            {pdfDoc && !isLoading && (
              <div className="flex flex-col gap-3">
                {/* Top toolbar */}
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" data-testid="badge-page-count">
                      Page {currentPage} of {totalPages}
                    </Badge>
                    <Badge variant="outline" data-testid="badge-zoom-level">
                      {Math.round(scale * 100)}%
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="icon"
                      variant="outline"
                      onClick={() => goToPage(1)}
                      disabled={currentPage <= 1}
                      data-testid="button-first-page"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => goToPage(currentPage - 1)}
                      disabled={currentPage <= 1}
                      data-testid="button-prev-page-top"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      Prev
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => goToPage(currentPage + 1)}
                      disabled={currentPage >= totalPages}
                      data-testid="button-next-page-top"
                    >
                      Next
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                {/* Canvas */}
                <Card className="overflow-auto max-h-[calc(100vh-280px)] flex justify-center p-4">
                  <canvas
                    ref={canvasRef}
                    className="shadow-sm"
                    style={{ display: "block" }}
                    data-testid="canvas-pdf"
                  />
                </Card>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
