// node share.cjs
const fs = require('node:fs')
const read = file => fs.readFileSync(__dirname+'/'+file,'utf8')
const logo = fs.readFileSync(__dirname+'/logo.png').toString('base64')
const html = read('index.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
  .replace(/<script src="(.*?)"><\/script>/g,(_,file)=>'<script>'+read(file).replaceAll('src="logo.png"','src="data:image/png;base64,'+logo+'"')+'</script>')
fs.writeFileSync(__dirname+'/MeetingPeek.html',html)
