import type React from 'react'

const Container = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => <div className={`container mx-auto w-full px-5 md:px-8 ${className}`}>{children}</div>

export default Container
