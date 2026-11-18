# Technische Erklärung: RAGFlow API Client & Automated Multi-Persona Pipeline

Das Projekt ist eine automatisierte Orchestrierungs- und ETL-Pipeline auf Basis von Python und deklarativen Bruno-REST-API-Collections, die an eine RAGFlow-Instanz (Retrieval-Augmented Generation) angebunden ist. Es dient der automatisierten Überführung unstrukturierter Projektanforderungen und Quelldokumente in zielgruppenspezifische, quellenbasierte KI-Personas sowie deren Bereitstellung über interaktive Schnittstellen.

### Funktionaler Ablauf

1. **Bereitstellung der Eingangsdaten (Input):** Der Prozess beginnt mit der Bereitstellung eines projektbezogenen Datenverzeichnisses, das die inhaltlichen Anforderungen (z. B. Spezifikationen in Markdown oder JSON) sowie Quelldokumente (wie PDF-, TXT- oder CSV-Dateien) als Wissensbasis enthält.

2. **Anforderungsanalyse und Feature-Extraktion:** Ein Analysemodul verarbeitet die Anforderungsdokumente, trennt explizit definierte von implizit abgeleiteten Zielgruppenmerkmalen und strukturiert diese in maschinenlesbare Datenmodelle vor.

3. **Generierung zielgruppenspezifischer System-Prompts:** Über die deklarative Bruno CLI wird eine REST-API-Anfrage an ein Sprachmodell in RAGFlow gesendet, welches auf Basis der extrahierten Merkmale differenzierte System-Prompts für unterschiedliche Rollenprofile (Personas) generiert und als Markdown-Dateien ablegt.

4. **Initialisierung der Wissensdatenbank & Dokumentenverarbeitung:** Über die RAGFlow-REST-API wird ein projektbezogener Wissensspeicher (Dataset) angelegt, Quelldokumente werden für den Upload aufbereitet (inklusive automatischer PDF-Segmentierung zur Vermeidung von Verarbeitungs-Timeouts) und hochgeladen. Der anschließende Chunking- und Parsing-Prozess in RAGFlow wird asynchron über Statusabfragen (Polling) überwacht, bis alle Dokumente verarbeitet sind.

5. **Provisionierung der Chat-Assistenten:** Für jedes definierte Rollenprofil erzeugt die Pipeline über entsprechende Bruno-API-Aufrufe einen spezialisierten Chat-Assistenten in RAGFlow und verknüpft dessen System-Prompt direkt mit dem befüllten Wissens-Dataset.

6. **Interaktive Multi-Persona-Kommunikation:** Über eine REST- und SSE-Schnittstelle (FastAPI) mit React-Web-Frontend oder alternativ über ein Terminal-Interface interagieren Anwender mit einzelnen oder mehreren Personas synchron (inklusive Tagging mittels `@Persona`), wobei die Session- und Konversationshistorie pro Projekt verwaltet wird.

7. **Validierung und Berichtsausgabe (Output):** Neben den generierten Antworten erfasst das System alle referenzierten RAG-Quellennachweise und Zitate aus der Wissensbasis und exportiert den vollständigen Dialog bei Bedarf als strukturierten Prüfbericht in Markdown.

