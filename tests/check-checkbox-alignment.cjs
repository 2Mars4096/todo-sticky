const assert = require('node:assert/strict')
const { seedBridge, launch, testUrl } = require('./helpers/browser-fixture.cjs')
;(async () => {
  const browser = await launch()
  try {
    const page = await browser.newPage({ locale:'en-US', viewport:{width:460,height:640} })
    await page.addInitScript(seedBridge)
    await page.goto(testUrl)
    await page.getByRole('button',{name:'Show steps for Share the first usable todo-sticky release. 1 of 3 done',exact:true}).click()
    for (const width of [340,460]) {
      await page.setViewportSize({width,height:640})
      const metrics = await page.locator('.task-item:not(.other-date)').evaluateAll(rows => rows.map(row => {
        const check=row.querySelector('.task-checkbox'), title=row.querySelector('.task-title-line')
        const square=getComputedStyle(check,'::before'), text=getComputedStyle(title)
        const a=check.getBoundingClientRect(), b=title.getBoundingClientRect()
        const svg=row.querySelector('.task-drag-handle svg'), icon=svg?.getBoundingClientRect(), ink=svg?.getBBox()
        const half=(24-parseFloat(square.width))/2
        const gapBefore=icon ? a.x+half-(icon.x+ink.x+ink.width) : null
        const gapAfter=b.x-(a.right-half)
        return {step:row.classList.contains('subtask'),gripX:icon?icon.x:null,boxX:a.x,gapBefore,gapAfter,size:parseFloat(square.height),font:parseFloat(text.fontSize),hit:a.width,background:getComputedStyle(check).backgroundColor,delta:Math.abs(a.y+a.height/2-(b.y+parseFloat(text.lineHeight)/2))}
      }))
      assert.ok(metrics.some(item=>item.font===13))
      // Steps indent their grips with their checkboxes; the grip-to-checkbox gap is the same at both levels.
      const gripped=metrics.filter(item=>item.gripX!==null), task=gripped.find(item=>!item.step), steps=gripped.filter(item=>item.step)
      assert.ok(task && steps.length>=2, 'a task and two steps with grips')
      for (const item of gripped) assert.ok(Math.abs((item.boxX-item.gripX)-(task.boxX-task.gripX))<0.5, `gap at ${width}px: ${item.boxX-item.gripX} vs ${task.boxX-task.gripX}`)
      for (const step of steps) assert.ok(step.gripX-task.gripX>=16, `step grip indent at ${width}px: ${step.gripX-task.gripX}`)
      for (const item of metrics) {assert.equal(item.size,item.font);assert.equal(item.hit,24);assert.equal(item.background,'rgba(0, 0, 0, 0)');assert.ok(item.delta<1);if(item.gapBefore!==null){assert.ok(Math.abs(item.gapBefore-item.gapAfter)<0.5);assert.ok(item.gapAfter<=9)}}
    }
    const check=page.getByRole('button',{name:'Book a dentist appointment. Status todo. Change status',exact:true})
    // Outer click target remains interactive beyond the smaller painted square.
    await check.click({position:{x:2,y:12}})
    await page.getByRole('button',{name:'Book a dentist appointment. Status done. Change status',exact:true}).waitFor()
    await page.screenshot({path:'/private/tmp/todo-checkbox-alignment.png'})
    console.log('PASS indented step grips with one grip-to-checkbox gap, equal visible dots/checkbox/title gaps, matching sizes and first-line centering for roots/steps at 340/460px, with working 24px click targets')
  } finally { await browser.close() }
})().catch(error=>{console.error(error);process.exit(1)})
