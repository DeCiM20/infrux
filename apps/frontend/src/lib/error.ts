export default class ReactError extends Error {
	constructor(title: string, message: string) {
		super(`${title}//${message}`)
		this.name = 'ReactError'
	}
}
