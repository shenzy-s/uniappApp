function positiveMenuId(value) {
  const menuId = Number(value)
  return Number.isFinite(menuId) && menuId > 0 ? menuId : null
}

function sourceMenuId(node = {}) {
  return positiveMenuId(
    node.sourceMenuId ??
    node.source_menu_id ??
    node.primaryRoute?.sourceMenuId ??
    node.primaryRoute?.source_menu_id ??
    node.primary_route?.sourceMenuId ??
    node.primary_route?.source_menu_id
  )
}

function childrenIndex(menuRows = []) {
  const result = new Map()
  menuRows.forEach((menu) => {
    const parentId = Number(menu.parentId ?? menu.parent_id ?? 0)
    const siblings = result.get(parentId) || []
    siblings.push(menu)
    result.set(parentId, siblings)
  })
  result.forEach((children) => {
    children.sort((left, right) => (
      Number(left.orderNum ?? left.order_num ?? 0) - Number(right.orderNum ?? right.order_num ?? 0) ||
      Number(left.menuId ?? left.menu_id ?? 0) - Number(right.menuId ?? right.menu_id ?? 0)
    ))
  })
  return result
}

function permissionChildren(parentId, byParent) {
  return (byParent.get(Number(parentId)) || [])
    .filter((menu) => String(menu.menuType ?? menu.menu_type) === 'F')
    .map((menu) => {
      const menuId = positiveMenuId(menu.menuId ?? menu.menu_id ?? menu.id)
      return {
        ...menu,
        menuId,
        sourceMenuId: menuId,
        navigationOnly: false,
        children: permissionChildren(menuId, byParent)
      }
    })
}

function navigationStatus(node = {}, source = null) {
  if (['planned', 'disabled'].includes(String(node.kind)) || ['planned', 'disabled'].includes(String(node.status))) {
    return '1'
  }
  return String(source?.status ?? '0')
}

export function navigationCatalogItems(response = {}) {
  const data = response?.data && !Array.isArray(response.data) ? response.data : response
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.items)) return data.items
  if (Array.isArray(data?.catalog)) return data.catalog
  return []
}

export function buildNavigationMenuTree(catalog = [], menuRows = []) {
  const menuById = new Map(menuRows.map((menu) => [
    Number(menu.menuId ?? menu.menu_id ?? menu.id),
    menu
  ]))
  const byParent = childrenIndex(menuRows)

  const project = (node = {}) => {
    const linkedMenuId = sourceMenuId(node)
    const source = linkedMenuId ? menuById.get(linkedMenuId) : null
    const navigationChildren = (Array.isArray(node.children) ? node.children : []).map(project)
    const buttonChildren = source ? permissionChildren(linkedMenuId, byParent) : []
    const children = [...navigationChildren, ...buttonChildren]
    const primaryRoute = node.primaryRoute ?? node.primary_route ?? {}
    return {
      ...(source || {}),
      menuId: source?.menuId ?? source?.menu_id ?? `nav:${node.navKey ?? node.nav_key}`,
      sourceMenuId: source?.menuId ?? source?.menu_id ?? null,
      navigationOnly: !source,
      navKey: node.navKey ?? node.nav_key,
      menuName: node.title || source?.menuName || source?.menu_name || '',
      menuType: source?.menuType ?? source?.menu_type ?? (children.length ? 'M' : 'C'),
      icon: node.icon || source?.icon || 'menu',
      orderNum: node.order ?? source?.orderNum ?? source?.order_num ?? 0,
      path: source?.path || node.canonicalPath || node.canonical_path || primaryRoute.canonicalPath || primaryRoute.canonical_path || '',
      routeName: source?.routeName ?? source?.route_name ?? node.routeName ?? node.route_name ?? primaryRoute.routeName ?? primaryRoute.route_name,
      perms: source?.perms || '',
      component: source?.component || '',
      status: navigationStatus(node, source),
      createTime: source?.createTime ?? source?.create_time,
      children
    }
  }

  return (Array.isArray(catalog) ? catalog : [])
    .map(project)
    .sort((left, right) => Number(left.orderNum || 0) - Number(right.orderNum || 0))
}
