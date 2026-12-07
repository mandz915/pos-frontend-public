import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  AiAnomalyRequest,
  AiAnomalyResponse,
  AiAskRequest,
  AiAskResponse,
  AiHelpRequest,
  AiHelpResponse,
  AiProductSearchRequest,
  AiProductSearchResponse,
  AiReorderRequest,
  AiReorderResponse,
} from '../models';
import { api } from '../util';

/** Gateway endpoints served by ai-api; see AI_CONTRACT.md. The model key lives server-side, never here. */
@Injectable({ providedIn: 'root' })
export class AiApi {
  private readonly http = inject(HttpClient);

  searchProducts(body: AiProductSearchRequest) {
    return this.http.post<AiProductSearchResponse>(api('/api/ai/product-search'), body);
  }
  ask(body: AiAskRequest) {
    return this.http.post<AiAskResponse>(api('/api/ai/insights/ask'), body);
  }
  reorderSuggestions(body: AiReorderRequest) {
    return this.http.post<AiReorderResponse>(api('/api/ai/reorder/suggestions'), body);
  }
  scanAnomalies(body: AiAnomalyRequest) {
    return this.http.post<AiAnomalyResponse>(api('/api/ai/anomalies/scan'), body);
  }
  /** Any signed-in user; the server answers from its procedures document, filtered by role. */
  help(body: AiHelpRequest) {
    return this.http.post<AiHelpResponse>(api('/api/ai/help'), body);
  }
}
