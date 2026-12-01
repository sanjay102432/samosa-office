# UML

Diagrams for SamosaOffice's structure and flows. They are intentionally
simplified: private helpers and purely visual components are omitted.

---

## 1. Component diagram

```mermaid
flowchart TB
    subgraph ENTRY["Entry"]
        HTML["index.html"]
        THEME["theme-init.js"]
        MAIN["main.tsx"]
    end

    subgraph SHELL["Application shell"]
        APP["App.tsx"]
        PROVIDER["AppProvider<br/>store.tsx"]
        ROUTER["router.ts"]
        PALETTE["CommandPalette"]
        TOASTS["Toasts"]
    end

    subgraph SITE["Marketing site"]
        LANDING["Landing"]
        GUIDE["Guide"]
        FAQ["Faq"]
        CONTACT["Contact"]
        SITELAYOUT["SiteLayout"]
    end

    subgraph WORK["Workspace"]
        DASH["Dashboard"]
        TOPBAR["AppTopBar"]
        DOC["DocEditor"]
        SHEET["SheetEditor"]
        VIEW["Viewer"]
        SETTINGS["SettingsPage"]
        IMPORT["importers.ts"]
    end

    subgraph DOCPARTS["Document parts"]
        EDM["editorDom.ts"]
        FIND["FindReplace"]
        LENS["LensPanel"]
    end

    subgraph SHEETPARTS["Spreadsheet parts"]
        OPS["sheetOps.ts"]
        CHART["Chart.tsx"]
    end

    subgraph CORE["Core libraries"]
        STORAGE["storage.ts"]
        DOCS["documents.ts"]
        DOCX["docx.ts"]
        XLSX["xlsx.ts"]
        FORMULA["formula.ts"]
        LENSLIB["lens.ts"]
        SAN["sanitize.ts"]
        FILES["files.ts"]
        SETLIB["settings.ts"]
    end

    subgraph PLATFORM["Browser"]
        IDB[("IndexedDB")]
        LS[("localStorage")]
        DOM["DOMParser / contentEditable"]
        SW["Service worker"]
        PRINT["window.print()"]
        BLOB["Blob + object URLs"]
    end

    HTML --> THEME
    HTML --> MAIN
    MAIN --> APP
    APP --> PROVIDER
    APP --> ROUTER
    APP --> PALETTE
    APP --> TOASTS
    APP --> SITELAYOUT
    SITELAYOUT --> LANDING
    SITELAYOUT --> GUIDE
    SITELAYOUT --> FAQ
    SITELAYOUT --> CONTACT
    APP --> DASH
    APP --> DOC
    APP --> SHEET
    APP --> VIEW
    APP --> SETTINGS
    DASH --> TOPBAR
    DASH --> IMPORT
    DOC --> EDM
    DOC --> FIND
    DOC --> LENS
    SHEET --> OPS
    SHEET --> CHART
    IMPORT --> DOCX
    IMPORT --> XLSX
    IMPORT --> SAN
    PROVIDER --> STORAGE
    PROVIDER --> SETLIB
    DOC --> DOCX
    DOC --> SAN
    DOC --> LENSLIB
    SHEET --> FORMULA
    SHEET --> LENSLIB
    VIEW --> DOCX
    VIEW --> XLSX
    VIEW --> SAN
    VIEW --> LENSLIB
    DASH --> DOCS
    DOCS --> FORMULA
    STORAGE --> IDB
    SETLIB --> LS
    SAN --> DOM
    DOC --> PRINT
    SHEET --> PRINT
    DOC --> BLOB
    SHEET --> BLOB
    VIEW --> BLOB
    SW --> APP
```

---

## 2. Class diagram

```mermaid
classDiagram
    direction LR

    class AppProvider {
        +Settings settings
        +AnyDocument[] docs
        +boolean docsLoaded
        +ToastItem[] toasts
        +Command[] commands
        +boolean paletteOpen
        +updateSettings(patch)
        +saveDoc(doc) Promise~boolean~
        +removeDoc(id)
        +clearDocs()
        +refreshDocs()
        +toast(message, kind)
        +dismissToast(id)
        +setScopedCommands(scope, commands)
        +setPaletteOpen(open)
    }

    class TextDocument {
        +string id
        +string name
        +"document" type
        +string content
        +PageSetup page
        +string fontFamily
        +number createdAt
        +number updatedAt
    }

    class SpreadsheetDocument {
        +string id
        +string name
        +"spreadsheet" type
        +SpreadsheetSheet[] sheets
        +string activeSheetId
        +number createdAt
        +number updatedAt
    }

    class SpreadsheetSheet {
        +string id
        +string name
        +number rows
        +number cols
        +Record data
        +Record colWidths
        +boolean freezeRow
        +boolean freezeCol
    }

    class SpreadsheetCell {
        +string value
        +string formula
        +CellStyle style
    }

    class PageSetup {
        +"a4|letter|legal|custom" size
        +number customWidthMm
        +number customHeightMm
        +"portrait|landscape" orientation
        +"narrow|normal|wide" margin
        +1|2|3 columns
        +number lineHeight
        +"none|single|double" border
    }

    class DocEditor {
        -string name
        -PageSetup page
        -FormatState fmt
        -number zoom
        -boolean focus
        -boolean lens
        +persist() Promise~boolean~
        +exportAs(kind)
        +printDoc()
        +insertTOC()
        +speak()
    }

    class SheetEditor {
        -SpreadsheetSheet[] sheets
        -string activeId
        -Sel selection
        -Editing editing
        -Record filters
        +update(fn)
        +updateAll(fn)
        +undo()
        +redo()
        +openChart(type)
        +autoSum()
        +exportAs(kind)
    }

    class Viewer {
        -Item[] items
        -string activeId
        -number zoom
        -number rotate
        +add(files)
        +close(id)
        +editCopy()
    }

    class FormulaEngine {
        +string[] FUNCTION_NAMES
        +evaluateFormula(formula, ctx) Scalar
        +createCalculator(sheets) Calculator
        +formatValue(value, style, currency) string
        +shiftFormula(formula, axis, at, delta) string
        +colName(index) string
        +colIndex(name) number
    }

    class Storage {
        +saveDocument(doc)
        +getDocument(id)
        +getAllDocuments()
        +deleteDocument(id)
        +clearAllDocuments()
        +storageEstimate()
        +requestPersistence()
    }

    class Sanitizer {
        +sanitizeHTML(html) string
        +escapeHTML(text) string
        +htmlToText(html) string
        +textToHTML(text) string
        +markdownToHTML(md) string
        +htmlToMarkdown(html) string
    }

    class Docx {
        +readDocxAsHTML(file) Promise~string~
        +exportDocx(html, page) Promise~Blob~
        +readPDFAsHTML(file) Promise~string~
    }

    class Xlsx {
        +importXLSX(file) Promise~SpreadsheetSheet[]~
        +exportXLSX(sheets) Promise~Blob~
    }

    class Lens {
        +analyzeText(text) TextInsights
        +summarize(text, count) string[]
        +profileColumns(rows, headerRow) ColumnProfile[]
        +formatMinutes(minutes) string
    }

    AppProvider --> TextDocument
    AppProvider --> SpreadsheetDocument
    SpreadsheetDocument --> SpreadsheetSheet
    SpreadsheetSheet --> SpreadsheetCell
    TextDocument --> PageSetup
    AppProvider --> Storage
    AppProvider --> DocEditor
    AppProvider --> SheetEditor
    AppProvider --> Viewer
    DocEditor --> Docx
    DocEditor --> Sanitizer
    DocEditor --> Lens
    SheetEditor --> FormulaEngine
    SheetEditor --> Xlsx
    SheetEditor --> Lens
    Viewer --> Docx
    Viewer --> Xlsx
    Viewer --> Sanitizer
    Viewer --> Lens
```

---

## 3. Route-state diagram

```mermaid
stateDiagram-v2
    [*] --> Landing: hash is /
    Landing --> Guide: #/guide
    Landing --> FAQ: #/faq
    Landing --> Contact: #/contact
    Landing --> Dashboard: Open app / #/app
    Guide --> Landing: logo
    FAQ --> Landing: logo
    Contact --> Landing: logo
    Dashboard --> DocEditor: create/open document
    Dashboard --> SheetEditor: create/open spreadsheet
    Dashboard --> Viewer: Viewer
    Dashboard --> Settings: Settings
    DocEditor --> Dashboard: back to files
    SheetEditor --> Dashboard: back to files
    Viewer --> DocEditor: Edit a copy
    Viewer --> SheetEditor: Edit a copy
    Settings --> Dashboard: back
    DocEditor --> NotFound: missing id
    SheetEditor --> NotFound: missing id
```

`NotFound` renders inside the workspace when a document id is absent, and inside
the site layout for unknown hash routes.

---

## 4. Document save sequence

```mermaid
sequenceDiagram
    actor U as User
    participant E as DocEditor
    participant S as Sanitizer
    participant P as AppProvider
    participant DB as IndexedDB

    U->>E: types or formats
    E->>E: markDirty() and restart timer
    Note over E: autosave delay 0.5–5 s
    E->>E: persist()
    E->>S: sanitizeHTML(editor.innerHTML)
    S-->>E: cleaned HTML
    E->>P: saveDoc(next TextDocument)
    P->>DB: put(doc) in documents
    alt write succeeds
        DB-->>P: success
        P-->>E: true
        E->>E: status = saved, savedAt = now
    else quota or blocked
        DB-->>P: error
        P->>P: toast("Could not save…", error)
        P-->>E: false
        E->>E: status = unsaved
    end
```

On `beforeunload` or unmount, a dirty editor calls `persist()` once more. The
browser may still cancel an asynchronous write during unload, which is why the
status pill is conservative.

---

## 5. Import sequence

```mermaid
sequenceDiagram
    actor U as User
    participant D as Dashboard/Viewer
    participant I as importers.ts
    participant Z as JSZip
    participant X as docx.ts/xlsx.ts
    participant S as Sanitizer
    participant P as AppProvider
    participant DB as IndexedDB

    U->>D: drop or choose file
    D->>D: check size (50 MB editable)
    D->>I: importToDocument(file)
    alt .docx
        I->>X: readDocxAsHTML(file)
        X->>Z: loadAsync(arrayBuffer)
        Z-->>X: word/document.xml
        X-->>I: HTML
        I->>S: sanitizeHTML(html)
    else .xlsx
        I->>X: importXLSX(file)
        X->>Z: loadAsync(arrayBuffer)
        Z-->>X: workbook + sheets
        X-->>I: SpreadsheetSheet[]
    else .csv/.tsv
        I->>I: parseCSV(text)
    else .md/.html/.txt/.pdf
        I->>S: markdownToHTML / sanitize / textToHTML / PDF text
    end
    I-->>D: WorkDocument
    D->>P: saveDoc(doc)
    P->>DB: put(doc)
    D->>D: navigate to editor
```

Failures are per-file: the dashboard loops over up to 20 files, toasts a message
for each failure, and still imports the rest.

---

## 6. Export sequence

```mermaid
sequenceDiagram
    actor U as User
    participant E as DocEditor/SheetEditor
    participant L as docx.ts/xlsx.ts
    participant C as formula.ts
    participant F as files.ts
    participant B as Browser

    U->>E: File → Download
    alt DOCX
        E->>L: exportDocx(html, page)
        L->>L: sanitize + walk blocks
        L-->>E: Blob
    else XLSX
        E->>C: createCalculator(sheets)
        E->>L: exportXLSX(sheets)
        L->>C: value(sheet, row, col) for formulas
        C-->>L: cached results
        L-->>E: Blob
    else CSV/TSV
        E->>C: sheetToMatrix + formatValue
        E->>F: toCSV(rows) with injection guard
        F-->>E: string
    else PDF
        E->>B: print stylesheet + window.print()
        B-->>U: Save as PDF dialog
    end
    E->>F: downloadFile(blob, name)
    F->>B: object URL + a[download]
    B-->>U: file saved
```

---

## 7. Formula evaluation sequence

```mermaid
sequenceDiagram
    participant G as SheetEditor
    participant C as createCalculator
    participant F as evaluateFormula
    participant T as Tokenizer/Parser
    participant M as Memo map

    G->>C: createCalculator(sheets)
    G->>C: value(sheet, r, c)
    C->>M: lookup "sheetId|r:c"
    alt cached
        M-->>C: Scalar
    else empty cell
        C-->>G: ""
    else plain value
        C->>C: rawToScalar(value)
        C->>M: store
    else formula
        C->>C: visiting.add(key)
        C->>F: evaluateFormula(formula, ctx)
        F->>T: parse (cache hit or tokenize)
        T-->>F: AST
        F->>C: ctx.cell(sheet, r, c) for references
        alt reference loops back
            C-->>F: #CIRC!
        end
        F-->>C: Scalar
        C->>C: visiting.delete(key)
        C->>M: store result
    end
    C-->>G: Scalar
```

Range references are expanded into matrices before functions such as `SUM`,
`VLOOKUP` and `SUMPRODUCT` consume them.

---

## 8. Sheet edit state

```mermaid
stateDiagram-v2
    [*] --> Ready
    Ready --> Selecting: mouse down / arrow keys
    Selecting --> Ready: mouse up
    Ready --> Editing: type / Enter / F2 / double-click
    Editing --> Ready: Enter (move down)
    Editing --> Ready: Tab (move right)
    Editing --> Ready: Escape (cancel)
    Ready --> Dirty: value, style, row/col change
    Dirty --> Dirty: more edits
    Dirty --> Saving: autosave delay
    Saving --> Clean: IndexedDB write ok
    Saving --> Dirty: write failed
    Clean --> Ready: continue
    Ready --> Ready: undo / redo
    Ready --> [*]: navigate away (flush if dirty)
```

Undo and redo replace the whole workbook snapshot, so selection is not restored.

---

## 9. Viewer sequence

```mermaid
sequenceDiagram
    actor U as User
    participant V as Viewer
    participant P as prepare()
    participant X as docx/xlsx/sanitize
    participant F as iframe/object URL

    U->>V: drop up to 20 files
    V->>P: prepare(file)
    P->>P: kindOf(file), createObjectURL
    alt PDF or media
        P-->>V: url + kind
        V->>F: iframe/video/audio src = url
    else DOCX/MD/HTML
        P->>X: read/sanitize
        X-->>P: html
        V->>F: sandbox="" srcDoc with CSP
    else XLSX/CSV
        P->>X: import + calculate + format
        X-->>P: table matrices
        V->>V: render first 2000 rows
    else code/text
        P->>P: slice to 2 MB
        V->>V: render first 20000 lines
    end
    U->>V: Edit a copy
    V->>X: importToDocument(active.file)
    V->>V: save + navigate to editor
```

Object URLs are revoked on tab close and on unmount.

---

## 10. Settings backup and restore

```mermaid
sequenceDiagram
    actor U as User
    participant S as SettingsPage
    participant P as AppProvider
    participant N as normalizeDocument
    participant C as Sanitizer
    participant DB as IndexedDB

    U->>S: Backup
    S->>P: docs
    S->>S: JSON { app, version: 2, exportedAt, documents }
    S->>U: download .json

    U->>S: Restore + choose file
    S->>S: JSON.parse + validate array
    loop first 5000 valid documents
        S->>N: normalizeDocument(raw)
        N-->>S: WorkDocument
        opt document
            S->>C: sanitizeHTML(content)
        end
        S->>P: saveDoc(doc)
        P->>DB: put(doc)
    end
    S->>P: refreshDocs()
    S->>U: toast("Restored N files")
```

Invalid records are skipped. A tampered backup cannot inject unsanitized HTML
because document content is cleaned again during restore.

---

## 11. Entity relationship

```mermaid
erDiagram
    DOCUMENT ||--o| PAGE_SETUP : has
    SPREADSHEET ||--|{ SHEET : contains
    SHEET ||--o{ CELL : stores
    CELL ||--o| CELL_STYLE : styles
    SETTINGS ||--|| ACCENT : uses

    DOCUMENT {
        string id PK
        string name
        string type
        string content
        number createdAt
        number updatedAt
    }
    PAGE_SETUP {
        string size
        string orientation
        string margin
        int columns
        float lineHeight
        string border
    }
    SPREADSHEET {
        string id PK
        string name
        string type
        string activeSheetId
        number updatedAt
    }
    SHEET {
        string id PK
        string name
        int rows
        int cols
        bool freezeRow
        bool freezeCol
    }
    CELL {
        string key
        string value
        string formula
    }
    CELL_STYLE {
        bool bold
        bool italic
        string align
        string color
        string bg
        string fmt
        int decimals
        bool wrap
    }
    SETTINGS {
        string theme
        string accent
        string density
        string currency
        int autosaveDelay
    }
    ACCENT {
        string label
        string color
        string strong
    }
```

In IndexedDB, `DOCUMENT` and `SPREADSHEET` share one `documents` store keyed by
`id`, with indexes on `type` and `updatedAt`.
