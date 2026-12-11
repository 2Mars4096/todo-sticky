// Shared source-audit implementation copied from the owning Shiprite tool; no runtime sibling dependency.
// Read-only Dart AST inventory. Uses the analyzer already shipped with Flutter tools.
import 'dart:convert';
import 'dart:io';
import 'package:analyzer/dart/analysis/utilities.dart';
import 'package:analyzer/dart/ast/ast.dart';
import 'package:analyzer/dart/ast/visitor.dart';

const widgetNames = {'Text','TextSpan','Tooltip','Semantics','InputDecoration','NavigationDestination','BottomNavigationBarItem','NavigationRailDestination','IconButton','Icon','Image','LinearProgressIndicator','CircularProgressIndicator','AlertDialog','SimpleDialog','MaterialBanner','SnackBar'};
const textArguments = {'text','label','labelText','hintText','helperText','errorText','semanticLabel','semanticsLabel','tooltip','message'};

class InventoryVisitor extends RecursiveAstVisitor<void> {
  InventoryVisitor(this.file, this.lineInfo, this.callees, this.argumentIndexes, this.trimmedCallees, this.messages, this.dynamicCalls, this.raw, this.diagnostics);
  final String file;
  final dynamic lineInfo;
  final Set<String> callees, trimmedCallees;
  final Map<String,int> argumentIndexes;
  final List<Map<String,dynamic>> messages, dynamicCalls, raw, diagnostics;
  Map<String,dynamic> location(AstNode node) {
    final where=lineInfo.getLocation(node.offset);
    return {'file':file,'line':where.lineNumber,'column':where.columnNumber};
  }
  String? constant(Expression expression) {
    if(expression is StringLiteral) return expression.stringValue;
    if(expression is ParenthesizedExpression) return constant(expression.expression);
    if(expression is BinaryExpression && expression.operator.lexeme=='+') {
      final left=constant(expression.leftOperand),right=constant(expression.rightOperand);
      if(left!=null&&right!=null)return left+right;
    }
    return null;
  }
  void collect(Expression expression, String kind, bool trim) {
    final value=constant(expression);
    if(value!=null){if(value.trim().isNotEmpty)messages.add({...location(expression),'key':trim?value.trim():value,'kind':kind,'literal':value});return;}
    if(expression is ParenthesizedExpression){collect(expression.expression,kind,trim);return;}
    if(expression is ConditionalExpression){collect(expression.thenExpression,'conditional',trim);collect(expression.elseExpression,'conditional',trim);return;}
    if(expression is SwitchExpression){for(final branch in expression.cases)collect(branch.expression,'switch',trim);return;}
    if(expression is BinaryExpression && expression.operator.lexeme=='??') {
      collect(expression.leftOperand,'fallback',trim);collect(expression.rightOperand,'fallback',trim);return;
    }
    if(expression is IndexExpression) {
      Expression? target=expression.target;
      while(target is ParenthesizedExpression){target=target.expression;}
      if(target is SetOrMapLiteral){
        for(final entry in target.elements){
          if(entry is MapLiteralEntry)collect(entry.value,'inline-map',trim);
          else dynamicCalls.add({...location(entry),'expression':entry.toSource(),'kind':'map-spread'});
        }
        return;
      }
    }
    dynamicCalls.add({...location(expression),'expression':expression.toSource(),'kind':kind});
  }
  void collectRaw(String widget, ArgumentList arguments) {
    if(!widgetNames.contains(widget))return;
    for(var index=0;index<arguments.arguments.length;index++){
      final argument=arguments.arguments[index];
      Expression? value;String? field;
      if(argument is NamedExpression){
        field=argument.name.label.name;
        if(textArguments.contains(field))value=argument.expression;
      }else if(widget=='Text'&&index==0){value=argument;field='data';}
      if(value==null)continue;
      final text=constant(value);
      if(text!=null&&RegExp(r'[A-Za-z\u00c0-\u024f\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]').hasMatch(text)) {
        raw.add({...location(value),'value':text,'widget':widget,'argument':field});
      }
    }
  }
  @override
  void visitMethodInvocation(MethodInvocation node) {
    final name=node.methodName.name;
    final index=argumentIndexes[name]??0;
    if(callees.contains(name)&&node.argumentList.arguments.length>index)collect(node.argumentList.arguments[index],'call',trimmedCallees.contains(name));
    collectRaw(widgetNames.contains(name)?name:node.target?.toSource()??'',node.argumentList);
    if({'StateError','FormatException','ArgumentError','Exception'}.contains(name)&&node.argumentList.arguments.isNotEmpty){
      final value=constant(node.argumentList.arguments.first);
      if(value!=null)diagnostics.add({...location(node),'value':value,'constructor':name});
    }
    super.visitMethodInvocation(node);
  }
  @override
  void visitInstanceCreationExpression(InstanceCreationExpression node) {
    final name=node.constructorName.type.toSource().split('<').first.split('.').last;
    collectRaw(name,node.argumentList);
    if({'StateError','FormatException','ArgumentError','Exception'}.contains(name)&&node.argumentList.arguments.isNotEmpty){
      final value=constant(node.argumentList.arguments.first);
      if(value!=null)diagnostics.add({...location(node),'value':value,'constructor':name});
    }
    super.visitInstanceCreationExpression(node);
  }
}

void main(List<String> args) {
  String? rootArg;final callees=<String>{},excludes=<String>{},trimmedCallees=<String>{};final argumentIndexes=<String,int>{};
  for(final arg in args){
    if(arg.startsWith('--root='))rootArg=arg.substring(7);
    else if(arg.startsWith('--callee='))callees.addAll(arg.substring(9).split(','));
    else if(arg.startsWith('--argument-index=')){final pair=arg.substring(17).split(':');if(pair.length!=2||int.tryParse(pair[1])==null||int.parse(pair[1])<0)throw ArgumentError('Expected --argument-index=callee:index');argumentIndexes[pair[0]]=int.parse(pair[1]);}
    else if(arg.startsWith('--trim-key='))trimmedCallees.addAll(arg.substring(11).split(','));
    else if(arg.startsWith('--exclude='))excludes.addAll(arg.substring(10).split(','));
    else if(arg=='--help'){stdout.writeln('dart --packages=FLUTTER/packages/flutter_tools/.dart_tool/package_config.json extract-dart-translations.dart --root=/repo/mobile/lib --callee=shipTr --trim-key=shipTr --exclude=l10n');return;}
    else throw ArgumentError('Unknown argument: $arg');
  }
  if(rootArg==null)throw ArgumentError('--root is required');
  if(callees.isEmpty)callees.add('shipTr');
  final root=Directory(Directory(rootArg).absolute.resolveSymbolicLinksSync());
  final files=<String>[],messages=<Map<String,dynamic>>[],dynamicCalls=<Map<String,dynamic>>[],raw=<Map<String,dynamic>>[],diagnostics=<Map<String,dynamic>>[],errors=<Map<String,dynamic>>[],links=<String>[];
  final entries=root.listSync(recursive:true,followLinks:false)..sort((a,b)=>a.path.compareTo(b.path));
  for(final entry in entries){
    final relative=entry.path.substring(root.path.length+1).replaceAll('\\','/');
    if(relative.split('/').any(excludes.contains))continue;
    if(entry is Link){links.add(relative);continue;}
    if(entry is! File||!relative.endsWith('.dart'))continue;
    files.add(relative);
    final result=parseString(content:entry.readAsStringSync(),path:entry.path,throwIfDiagnostics:false);
    for(final error in result.errors){errors.add({'file':relative,'offset':error.offset,'message':error.message});}
    result.unit.accept(InventoryVisitor(relative,result.lineInfo,callees,argumentIndexes,trimmedCallees,messages,dynamicCalls,raw,diagnostics));
  }
  stdout.writeln(const JsonEncoder.withIndent('  ').convert({'schema':1,'parser':'dart-analyzer','sdk':Platform.version.split(' ').first,'callees':callees.toList()..sort(),'argumentIndexes':argumentIndexes,'trimmedCallees':trimmedCallees.toList()..sort(),'excludedSegments':excludes.toList()..sort(),'files':files,'messages':messages,'dynamic':dynamicCalls,'raw':raw,'diagnostics':diagnostics,'unfollowedLinks':links,'parseErrors':errors}));
  if(errors.isNotEmpty)exitCode=1;
}
