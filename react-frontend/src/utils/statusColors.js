const STATUS_STYLES = {
  // Primary statuses (permit + building)
  'For Review':        { bg: '#FEF3C7', text: '#78350F' },
  Verified:            { bg: '#D1FAE5', text: '#065F46' },
  // Terminal permit statuses
  Expired:             { bg: '#FEE2E2', text: '#7F1D1D' },
  Revoked:             { bg: '#FEE2E2', text: '#7F1D1D' },
  // Manual building statuses
  'Under Construction':{ bg: '#DBEAFE', text: '#1E3A8A' },
  'Under Renovation':  { bg: '#DBEAFE', text: '#1E3A8A' },
  Condemned:           { bg: '#FEE2E2', text: '#7F1D1D' },
  // Findings / compliance / general
  Open:     { bg: '#FEE2E2', text: '#7F1D1D' },
  Resolved: { bg: '#D1FAE5', text: '#065F46' },
  Missing:  { bg: '#FEE2E2', text: '#7F1D1D' },
  Inactive: { bg: '#F3F4F6', text: '#374151' },
  Pass:     { bg: '#D1FAE5', text: '#065F46' },
  Fail:     { bg: '#FEE2E2', text: '#7F1D1D' },
  Verified_doc: { bg: '#D1FAE5', text: '#065F46' },
}

export function statusStyle(status) {
  return STATUS_STYLES[status] || { bg: '#F3F4F6', text: '#374151' }
}
