export class User {
  constructor(data = {}) {
    this.id = data.id || null
    this.username = data.username || ''
    this.email = data.email || ''
    this.phone = data.phone || ''
    this.avatar = data.avatar || ''
    this.role = data.role || 'user'
    this.createdAt = data.created_at || null
    this.updatedAt = data.updated_at || null
  }

  get isAdmin() {
    return this.role === 'admin'
  }

  get displayName() {
    return this.username || this.email || '未命名用户'
  }
}

export class LoginRequest {
  constructor(data = {}) {
    this.username = data.username || ''
    this.password = data.password || ''
  }
}

export class RegisterRequest {
  constructor(data = {}) {
    this.username = data.username || ''
    this.email = data.email || ''
    this.password = data.password || ''
    this.confirmPassword = data.confirm_password || ''
  }
}
