export class ApiResponse {
  constructor(data = {}) {
    this.code = data.code || 200
    this.message = data.message || ''
    this.data = data.data || null
  }

  get isSuccess() {
    return this.code === 200
  }
}

export class PaginationParams {
  constructor(data = {}) {
    this.page = data.page || 1
    this.pageSize = data.page_size || 20
    this.total = data.total || 0
    this.totalPages = data.total_pages || 0
  }

  get hasMore() {
    return this.page < this.totalPages
  }
}

export class ListItem {
  constructor(data = {}) {
    this.id = data.id || null
    this.name = data.name || ''
    this.description = data.description || ''
    this.createdAt = data.created_at || null
    this.updatedAt = data.updated_at || null
  }
}
